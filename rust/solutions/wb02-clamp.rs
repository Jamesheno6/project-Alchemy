pub fn adjust(pixel: u8, change: i32) -> u8 {
    i32::from(pixel).saturating_add(change).clamp(0, 255) as u8
}
