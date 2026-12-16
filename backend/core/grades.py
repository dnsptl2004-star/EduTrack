def calculate_grade(percentage):
    pct = float(percentage or 0)
    if pct >= 90:
        return 'O'
    if pct >= 80:
        return 'A+'
    if pct >= 70:
        return 'A'
    if pct >= 60:
        return 'B'
    if pct >= 50:
        return 'C'
    if pct >= 40:
        return 'D'
    return 'F'
