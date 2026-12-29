//! Reference and deliberately faulty functions for breaker tasks and Prompt Lab.
//! Every export has one shape: two i32 slices in, a text result in OUT.
use std::fmt::Debug;

static mut OUT: Vec<u8> = Vec::new();

#[unsafe(no_mangle)]
pub extern "C" fn alloc(n: usize) -> *mut i32 {
    Box::leak(vec![0i32; n.max(1)].into_boxed_slice()).as_mut_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn out_ptr() -> *const u8 {
    unsafe { (*(&raw const OUT)).as_ptr() }
}
fn put(v: impl Debug) -> usize {
    let s = format!("{v:?}").into_bytes();
    let n = s.len();
    unsafe { *(&raw mut OUT) = s };
    n
}

macro_rules! export {
    ($($name:ident = $f:expr;)*) => {$(
        /// # Safety
        /// Pointers come from `alloc` with matching lengths.
        #[unsafe(no_mangle)]
        pub unsafe extern "C" fn $name(a: *const i32, la: usize, b: *const i32, lb: usize) -> usize {
            let (a, b) = unsafe { (std::slice::from_raw_parts(a, la), std::slice::from_raw_parts(b, lb)) };
            #[allow(clippy::redundant_closure_call)]
            put(($f)(a, b))
        }
    )*};
}

type Dot = Result<i64, String>;
fn check(a: &[i32], b: &[i32]) -> Result<(), String> {
    if a.len() == b.len() { Ok(()) } else { Err("lengths differ".to_string()) }
}
fn exact(a: &[i32], b: &[i32]) -> i64 {
    let mut total = 0i64;
    for i in 0..a.len() { total += i64::from(a[i]) * i64::from(b[i]); }
    total
}
fn row(a: &[i32], b: &[i32], f: impl Fn(&mut [u8], i32)) -> Vec<u8> {
    let mut r: Vec<u8> = a.iter().map(|&v| v as u8).collect();
    f(&mut r, b[0]);
    r
}

export! {
    dot_exact = |a: &[i32], b: &[i32]| exact(a, b);
    dot_late_widen = |a: &[i32], b: &[i32]| -> i64 { a.iter().zip(b).map(|(x, y)| x.wrapping_mul(*y) as i64).sum() };

    lab_dot_ref = |a: &[i32], b: &[i32]| -> Dot { check(a, b)?; Ok(exact(a, b)) };
    lab_dot_truncate = |a: &[i32], b: &[i32]| -> Dot { Ok(a.iter().zip(b).map(|(x, y)| i64::from(*x) * i64::from(*y)).sum()) };
    lab_dot_late = |a: &[i32], b: &[i32]| -> Dot { check(a, b)?; Ok(a.iter().zip(b).map(|(x, y)| x.wrapping_mul(*y) as i64).sum()) };
    lab_dot_alloc = |a: &[i32], b: &[i32]| -> Dot { check(a, b)?; let p: Vec<i64> = a.iter().zip(b).map(|(x, y)| i64::from(*x) * i64::from(*y)).collect(); Ok(p.iter().sum()) };
    lab_dot_good = |a: &[i32], b: &[i32]| -> Dot { check(a, b)?; Ok(a.iter().zip(b).map(|(x, y)| i64::from(*x) * i64::from(*y)).sum()) };

    lab_bright_ref = |a: &[i32], b: &[i32]| row(a, b, |r, k| for p in r { *p = (i32::from(*p) + k).max(0).min(255) as u8 });
    lab_bright_sat = |a: &[i32], b: &[i32]| row(a, b, |r, k| for p in r.iter_mut() { *p = p.saturating_add(k as u8) });
    lab_bright_good = |a: &[i32], b: &[i32]| row(a, b, |r, k| for p in r.iter_mut() { let v = i32::from(*p) + k; *p = v.clamp(0, 255) as u8 });
    lab_bright_top = |a: &[i32], b: &[i32]| row(a, b, |r, k| for p in r.iter_mut() { let v = i32::from(*p) + k; *p = if v > 255 { 255 } else { v as u8 } });

    lab_mesh_ref = |a: &[i32], b: &[i32]| -> Vec<i32> { let s = b[0] as usize; (0..a.len() / s).map(|v| a[v * s + 1]).collect() };
    lab_mesh_five = |a: &[i32], _b: &[i32]| -> Vec<i32> { a.chunks_exact(5).map(|v| v[1]).collect() };
    lab_mesh_partial = |a: &[i32], b: &[i32]| -> Vec<i32> { a.iter().skip(1).step_by(b[0] as usize).copied().collect() };
    lab_mesh_good = |a: &[i32], b: &[i32]| -> Vec<i32> { a.chunks_exact(b[0] as usize).map(|v| v[1]).collect() };
}
