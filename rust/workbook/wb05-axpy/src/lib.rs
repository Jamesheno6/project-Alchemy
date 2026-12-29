//! Scale and add in place
//! Edit this file, then run: cargo test

#[derive(Debug, PartialEq)]
pub enum VecError {
    LengthMismatch { x: usize, y: usize },
}

/// y[i] += a * x[i]. On a mismatch, returns an error and leaves `y` unchanged.
pub fn axpy(a: f32, x: &[f32], y: &mut [f32]) -> Result<(), VecError> {
    todo!()
}
