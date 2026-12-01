
const PeriodWiseCycle = {

async savePeriod(date, periodLength, cycleLength) {

  if (!date || !periodLength || !cycleLength) {
    throw new Error("Please complete all cycle information.");
  }

  const startDate = new Date(date + "T00:00:00");

  if (isNaN(startDate.getTime())) {
    throw new Error("Please enter a valid period date.");
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (startDate > today) {
    throw new Error("Period start date cannot be in the future.");
  }

  const duration = Number(periodLength);
  const enteredCycleLength = Number(cycleLength);

  if (!Number.isFinite(duration) ||
      duration < 1 || duration > 10) {
    throw new Error("Period duration must be between 1 and 10 days.");
  }

  if (!Number.isFinite(enteredCycleLength) ||
      enteredCycleLength < 15 || enteredCycleLength > 60) {
    throw new Error("Cycle length must be between 15 and 60 days.");
  }

  // Retrieve existing records without changing them.
  const history = await this.getHistory();

  // Prevent duplicate period start dates.
  const duplicate = history.some(item => item.startDate === date);

  if (duplicate) {
    throw new Error("A period with this start date has already been recorded.");
  }

  // Find the closest earlier confirmed period.
  const previousRecord = history.find(item =>
    item.startDate < date
  );

  let calculatedCycleLength = enteredCycleLength;

  if (previousRecord) {

    const currentParts = date.split("-").map(Number);
    const previousParts = previousRecord.startDate
      .split("-")
      .map(Number);

    const currentDay = Date.UTC(
      currentParts[0],
      currentParts[1] - 1,
      currentParts[2]
    );

    const previousDay = Date.UTC(
      previousParts[0],
      previousParts[1] - 1,
      previousParts[2]
    );

    const actualInterval = Math.round(
      (currentDay - previousDay) / 86400000
    );

    if (actualInterval >= 15 && actualInterval <= 60) {
      calculatedCycleLength = actualInterval;
    }
  }

  const record = {
    startDate: date,
    periodLength: duration,
    cycleLength: calculatedCycleLength,
    createdAt: new Date().toISOString()
  };

  return await PeriodWiseDB.save("cycleRecords", record);
},

  calculatePredictions(record, history = []) {

    if (!record) return null;

    const start = new Date(record.startDate + "T12:00:00");

    if (isNaN(start.getTime())) return null;

    // Use up to three recent saved cycle-length estimates.
    const recentLengths = history
      .slice(0, 3)
      .map(item => Number(item.cycleLength))
      .filter(length =>
        Number.isFinite(length) &&
        length >= 15 &&
        length <= 60
      );

    // Fall back to the latest record when history is insufficient.
    const lengths = recentLengths.length
      ? recentLengths
      : [Number(record.cycleLength)];

    const averageCycleLength = Math.round(
      lengths.reduce((total, length) => total + length, 0) /
      lengths.length
    );

    const nextPeriod = new Date(start);

    nextPeriod.setDate(
      nextPeriod.getDate() + averageCycleLength
    );

    // Ovulation is estimated approximately 14 days
    // before the next expected period.
    const ovulation = new Date(nextPeriod);

    ovulation.setDate(ovulation.getDate() - 14);

    const fertileStart = new Date(ovulation);
    fertileStart.setDate(fertileStart.getDate() - 5);

    const fertileEnd = new Date(ovulation);
    fertileEnd.setDate(fertileEnd.getDate() + 1);

    return {
      nextPeriod,
      ovulation,
      fertileStart,
      fertileEnd,
      averageCycleLength
    };
  },

  formatDate(date) {

    return date.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

};
