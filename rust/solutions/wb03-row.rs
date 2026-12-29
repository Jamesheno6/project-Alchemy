pub fn row_sum(row: &[u8]) -> u64 {
    row.iter().map(|&p| u64::from(p)).sum()
}

pub fn argmax(scores: &[i32]) -> Option<usize> {
    let mut best = 0;
    for i in 1..scores.len() {
        if scores[i] > scores[best] {
            best = i;
        }
    }
    (!scores.is_empty()).then_some(best)
}
