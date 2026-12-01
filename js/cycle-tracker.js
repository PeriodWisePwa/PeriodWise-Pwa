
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
  const history = await PeriodWiseCycle.getHistory();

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
  averageCycleLength: enteredCycleLength,
  createdAt: new Date().toISOString()
};

  return await PeriodWiseDB.save("cycleRecords", record);
},
 
async getHistory() {

  const records = await PeriodWiseDB.getAll("cycleRecords");

  return records.sort((a, b) =>
    new Date(b.startDate) - new Date(a.startDate)
  );

},

async deletePeriod(id) {

  return await PeriodWiseDB.delete("cycleRecords", id);

},
  
calculatePredictions(record, history = []) {

  if (!record) return null;

  // Combine records and remove duplicate start dates.
  const allRecords = [record, ...history];

  const uniqueRecords = Array.from(
    new Map(
      allRecords.map(item => [item.startDate, item])
    ).values()
  );

  // Sort newest period first.
  uniqueRecords.sort((a, b) =>
    b.startDate.localeCompare(a.startDate)
  );

  const latestRecord = uniqueRecords[0];

  const start = new Date(
    latestRecord.startDate + "T12:00:00"
  );

  if (isNaN(start.getTime())) return null;

  // Calculate actual intervals between recorded periods.
  const actualLengths = [];

  for (let i = 0; i < uniqueRecords.length - 1; i++) {

    const newer = uniqueRecords[i].startDate.split("-").map(Number);
    const older = uniqueRecords[i + 1].startDate.split("-").map(Number);

    const newerDay = Date.UTC(
      newer[0], newer[1] - 1, newer[2]
    );

    const olderDay = Date.UTC(
      older[0], older[1] - 1, older[2]
    );

    const interval = Math.round(
      (newerDay - olderDay) / 86400000
    );

    if (interval >= 15 && interval <= 60) {
      actualLengths.push(interval);
    }

    if (actualLengths.length === 3) break;
  }

  // Determine whether recent cycles are consistent or variable.
  let cyclePattern = "insufficient";
  let cycleRange = null;

  if (actualLengths.length >= 2) {

    const shortestCycle = Math.min(...actualLengths);
    const longestCycle = Math.max(...actualLengths);

    cycleRange = longestCycle - shortestCycle;

    cyclePattern = cycleRange > 7
      ? "variable"
      : "relatively_consistent";
  }

  // Use actual intervals where available.
  // Otherwise use the saved cycle-length estimate.
  const lengths = actualLengths.length
    ? actualLengths
    : [
        Number(
          latestRecord.averageCycleLength ??
          latestRecord.cycleLength
        )
      ];

  const validLengths = lengths.filter(length =>
    Number.isFinite(length) &&
    length >= 15 &&
    length <= 60
  );

  if (!validLengths.length) return null;

  const averageCycleLength = Math.round(
    validLengths.reduce((total, length) => total + length, 0) /
    validLengths.length
  );

  const nextPeriod = new Date(start);

  nextPeriod.setDate(
    nextPeriod.getDate() + averageCycleLength
  );

  // Estimate ovulation approximately 14 days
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
    averageCycleLength,
    cyclePattern,
    cycleRange,
    recentCycleLengths: actualLengths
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
