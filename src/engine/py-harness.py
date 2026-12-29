# Runs inside Pyodide in the app, and inside CPython in the content tests. Same grader in both.
def _alchemy_run(payload):
    import ast, contextlib, copy, io, json, math, traceback
    req = json.loads(payload)
    src, fn, tol = req["code"], req["fn"], req.get("tol") or 0
    out = {"stage": "ran", "results": [], "stdout": "", "message": "", "line": None, "technique": None}
    buf = io.StringIO()

    def where(e):
        lines = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == "<you>"]
        return lines[-1] if lines else None

    def same(a, b):
        if isinstance(a, bool) or isinstance(b, bool):
            return type(a) is type(b) and a == b
        if isinstance(a, (int, float)) and isinstance(b, (int, float)):
            if a == b:
                return True
            return tol > 0 and math.isfinite(a) and math.isfinite(b) and abs(a - b) <= tol
        if isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)):
            return len(a) == len(b) and all(same(x, y) for x, y in zip(a, b))
        return type(a) is type(b) and a == b

    try:
        tree = ast.parse(src, "<you>")
    except SyntaxError as e:
        out.update(stage="syntax", message=e.msg, line=e.lineno)
        return json.dumps(out)
    ban = req.get("forbid")
    if ban:
        used = sorted({n.func.id for n in ast.walk(tree) if isinstance(n, ast.Call) and isinstance(n.func, ast.Name)} & set(ban["calls"]))
        out["technique"] = {"ok": not used, "used": used, "why": ban["why"]}
    ns = {"__name__": "learner"}
    with contextlib.redirect_stdout(buf):
        try:
            exec(compile(tree, "<you>", "exec"), ns)
        except Exception as e:
            out.update(stage="load", message=f"{type(e).__name__}: {e}", line=where(e), stdout=buf.getvalue()[:4000])
            return json.dumps(out)
        f = ns.get(fn)
        if not callable(f):
            out.update(stage="missing", message=f"There is no function called {fn}.")
            return json.dumps(out)
        for c in req["cases"]:
            args = copy.deepcopy(c["args"])
            row = {"input": f"{fn}({', '.join(map(repr, args))})", "ok": False, "error": None, "line": None}
            row["expected"] = f"raises {c['raises']}" if c.get("raises") else repr(c.get("expect"))
            try:
                got = f(*args)
                row["actual"] = repr(got)[:300]
                row["ok"] = not c.get("raises") and same(got, c.get("expect"))
                if req.get("pure") and args != c["args"]:
                    row.update(ok=False, actual=row["actual"] + ", and it changed its input")
            except Exception as e:
                names = [k.__name__ for k in type(e).__mro__]
                row["actual"] = f"raises {type(e).__name__}"
                row["ok"] = bool(c.get("raises")) and c["raises"] in names
                if not row["ok"]:
                    row["error"], row["line"] = f"{type(e).__name__}: {e}", where(e)
            out["results"].append(row)
    out["stdout"] = buf.getvalue()[:4000]
    return json.dumps(out)
