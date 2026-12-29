#[derive(Debug, PartialEq)]
pub enum VecError {
    LengthMismatch { x: usize, y: usize },
}

pub fn axpy(a: f32, x: &[f32], y: &mut [f32]) -> Result<(), VecError> {
    if x.len() != y.len() {
        return Err(VecError::LengthMismatch { x: x.len(), y: y.len() });
    }
    for (y, x) in y.iter_mut().zip(x) {
        *y += a * x;
    }
    Ok(())
}
