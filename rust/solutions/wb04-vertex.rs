pub fn component(buf: &[f32], stride: usize, v: usize, c: usize) -> Option<f32> {
    if c >= stride {
        return None;
    }
    buf.chunks_exact(stride).nth(v).map(|vertex| vertex[c])
}
