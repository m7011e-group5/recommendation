function calculateCompatibility(student, group) {

    // Check if the student and group belong to the same course
    if (student.course_id !== group.course_id) {
        return null;
    }

    // Initialize compatibility score
    let score = 0;

    // Compare study style (40 points)
    if (student.study_style === group.study_style) {
        score += 40;
    }

    // Compare study location (30 points)
    if (student.study_location === group.study_location) {
        score += 30;
    }

    // Compare study goal (30 points)
    if (student.study_goal === group.study_goal) {
        score += 30;
    }

    // Return compatibility score between 0 and 100
    return score;
}

module.exports = calculateCompatibility;