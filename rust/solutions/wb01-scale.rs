pub fn scale(pixel: u8, num: u8, den: u8) -> u8 {
    let wide = u16::from(pixel) * u16::from(num) / u16::from(den);
    wide.min(255) as u8
}
