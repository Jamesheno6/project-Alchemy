//! Read a vertex
//! Edit this file, then run: cargo test

/// Component `c` of vertex `v` in an interleaved buffer.
/// `None` when the vertex is incomplete or missing, or when `c` is not below `stride`.
pub fn component(buf: &[f32], stride: usize, v: usize, c: usize) -> Option<f32> {
    todo!()
}
