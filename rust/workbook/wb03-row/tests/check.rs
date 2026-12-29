use wb03_row::{argmax, row_sum};

#[test]
fn sums() {
    assert_eq!(row_sum(&[]), 0);
    assert_eq!(row_sum(&[40, 10, 25]), 75);
    assert_eq!(row_sum(&vec![255; 100_000]), 25_500_000);
}

#[test]
fn winners() {
    assert_eq!(argmax(&[]), None);
    assert_eq!(argmax(&[2, 9, 9, 1]), Some(1));
    assert_eq!(argmax(&[-8, -2, -5]), Some(1));
    assert_eq!(argmax(&[i32::MIN]), Some(0));
}
