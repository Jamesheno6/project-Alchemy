pub fn dot(a: &[i32], b: &[i32]) -> Option<i64> {
    if a.len() != b.len() {
        return None;
    }
    Some(a.iter().zip(b).map(|(x, y)| i64::from(*x) * i64::from(*y)).sum())
}
