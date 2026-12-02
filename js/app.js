document.addEventListener("DOMContentLoaded", async function () {

// =====================================
// 1. INITIALIZE PERIODWISE DATABASE
// =====================================

try {
await PeriodWiseDB.open();
console.log("PeriodWise database ready.");

} catch (error) {

console.error("Database initialization failed:", error);

alert(
  "PeriodWise could not initialize its local database. " +
  "Please try again using an updated browser."
);

return;

}

  // =====================================
// INITIALIZE TTC JOURNAL
// =====================================

if (window.PeriodWiseTtcJournal) {
  window.PeriodWiseTtcJournal.init();
}

  // INITIALIZE MEDICAL APPOINTMENT TRACKER
if (window.PeriodWiseAppointments) {
  window.PeriodWiseAppointments.init();
}

// =====================================
// 2. NAVIGATION
// =====================================

const initialPage =
window.location.hash.replace("#", "") || "dashboard";

showPage(initialPage);

const privacyButton =
document.getElementById("privacyButton");

if (privacyButton) {
privacyButton.addEventListener("click", function () {
showPage("privacy");
});
}

// =====================================
// 3. COMMON HELPER FUNCTIONS
// =====================================

function setMessage(elementId, message) {

const element = document.getElementById(elementId);

if (element) {
  element.textContent = message;
}

}

function formatDate(dateString) {

const date = new Date(dateString + "T12:00:00");

return date.toLocaleDateString(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric"
});

}

function createHistoryEntry(container, title, details, storeName, id) {

  const item = document.createElement("div");
  item.className = "history-item";

  const heading = document.createElement("strong");
  heading.textContent = title;

  const description = document.createElement("p");
  description.textContent = details;

  const deleteButton = document.createElement("button");

  deleteButton.type = "button";
  deleteButton.textContent = "Delete";
  deleteButton.className = "secondary-button";

  deleteButton.addEventListener("click", async function () {

    const confirmed = window.confirm(
      "Are you sure you want to delete this record?"
    );

    if (!confirmed) return;

    try {

      await PeriodWiseDB.delete(storeName, id);

      if (storeName === "cycleRecords") {
        await loadCycleHistory();

      } else if (storeName === "bbtRecords") {
        await loadBBTHistory();

      } else if (storeName === "lhRecords") {
        await loadLHHistory();

      } else if (storeName === "pregnancyTests") {
        await loadPregnancyTestHistory();

      } else if (storeName === "symptomRecords") {
        await loadFertilityHistory();
      }

    } catch (error) {

      console.error("Record deletion failed:", error);

      alert("Unable to delete this record. Please try again.");

    }

  });

  item.appendChild(heading);
  item.appendChild(description);
  item.appendChild(deleteButton);

  container.appendChild(item);

}


// =====================================
// 4. CYCLE TRACKER
// =====================================

const cycleForm =
document.getElementById("cycleForm");

const periodStart =
document.getElementById("periodStart");

const periodDuration =
document.getElementById("periodDuration");

const cycleLength =
document.getElementById("cycleLength");

if (periodStart) {
periodStart.max = new Date().toLocaleDateString("en-CA");
}

let cycleLengthConfirmed = false;

if (cycleForm) {

  const confirmationBox =
    document.getElementById("cycleLengthConfirmation");

  const suggestionMessage =
    document.getElementById("cycleLengthSuggestion");

  const confirmButton =
    document.getElementById("confirmCycleLength");

  const changeButton =
    document.getElementById("changeCycleLength");

  cycleForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    if (!cycleLengthConfirmed) {

      try {

        const history = await PeriodWiseCycle.getHistory();

        const dates = [
          periodStart.value,
          ...history.map(item => item.startDate)
        ];

        const uniqueDates = [...new Set(dates)]
          .sort((a, b) => b.localeCompare(a));

        const actualLengths = [];

        for (let i = 0; i < uniqueDates.length - 1; i++) {

          const newer = new Date(
            uniqueDates[i] + "T00:00:00Z"
          );

          const older = new Date(
            uniqueDates[i + 1] + "T00:00:00Z"
          );

          const interval = Math.round(
            (newer - older) / 86400000
          );

          if (interval >= 15 && interval <= 60) {
            actualLengths.push(interval);
          }

          if (actualLengths.length === 3) break;
        }

        let suggestedLength;

        if (actualLengths.length > 0) {

          suggestedLength = Math.round(
            actualLengths.reduce((sum, value) => sum + value, 0) /
            actualLengths.length
          );

          suggestionMessage.textContent =
            actualLengths.length === 1
              ? "Based on your previous period records, your last cycle was " +
                suggestedLength + " days. Is this correct?"
              : "Based on your recent period records, your average cycle length is " +
                suggestedLength + " days. Is this correct?";

        } else {

          suggestedLength = Number(cycleLength.value);

          suggestionMessage.textContent =
            "You don't have enough previous period records to calculate an average. Would you like to use " +
            suggestedLength + " days as your usual cycle length?";

        }

        cycleLength.value = suggestedLength;

        confirmationBox.style.display = "block";

        setMessage(
          "cycleMessage",
          "Please review your cycle length before saving."
        );

        confirmationBox.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });

        return;

      } catch (error) {

        console.error("Cycle length calculation error:", error);

        setMessage(
          "cycleMessage",
          "Unable to calculate your cycle length. Please try again."
        );

        return;

      }
    }

    setMessage("cycleMessage", "Saving your period...");

    try {

      await PeriodWiseCycle.savePeriod(
        periodStart.value,
        Number(periodDuration.value),
        Number(cycleLength.value)
      );

      setMessage(
        "cycleMessage",
        "Your period record has been saved successfully."
      );

      cycleForm.reset();

      periodDuration.value = 5;
      cycleLength.value = 28;

      cycleLengthConfirmed = false;

      confirmationBox.style.display = "none";

      await loadCycleHistory();

    } catch (error) {

      console.error("Cycle saving error:", error);

      cycleLengthConfirmed = false;

      setMessage(
        "cycleMessage",
        error.message || "Unable to save your period."
      );

    }

  });

  confirmButton.addEventListener("click", function () {

    cycleLengthConfirmed = true;

    confirmationBox.style.display = "none";

    cycleForm.requestSubmit();

  });

  changeButton.addEventListener("click", function () {

    cycleLengthConfirmed = true;

    confirmationBox.style.display = "none";

    setMessage(
      "cycleMessage",
      "Enter your usual cycle length, then tap Save Period."
    );

    cycleLength.focus();

  });

}

function updateHomeCycleOverview(records) {

  const status = document.getElementById("homeCycleStatus");
  const cycleDayDisplay = document.getElementById("homeCycleDay");
  const nextPeriodDisplay = document.getElementById("homeNextPeriod");
  const message = document.getElementById("homeCycleMessage");
  const button = document.getElementById("homeCycleButton");

  if (!status || !cycleDayDisplay ||
      !nextPeriodDisplay || !message) return;

  // No saved period records.
  if (!records || records.length === 0) {

    status.textContent = "Getting started";
    cycleDayDisplay.textContent = "--";
    nextPeriodDisplay.textContent = "Not available yet";
    message.textContent = "Add your last period date to begin.";

    if (button) {
      button.textContent = "Set Up Cycle Tracker";
    }

    return;
  }

  // The latest period is the first record.
  const latestRecord = records[0];

  const parts = latestRecord.startDate.split("-").map(Number);

  const startDay = Date.UTC(
    parts[0], parts[1] - 1, parts[2]
  );

  const today = new Date();

  const todayDay = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const cycleDay = Math.floor(
    (todayDay - startDay) / 86400000
  ) + 1;

  status.textContent = "Tracking active";

  cycleDayDisplay.textContent =
    cycleDay > 0 ? cycleDay : "--";

  if (button) {
    button.textContent = "View Cycle Tracker";
  }

  const predictions =
    PeriodWiseCycle.calculatePredictions(
      latestRecord,
      records
    );

  if (!predictions) {
    nextPeriodDisplay.textContent = "Not available yet";
    message.textContent =
      "Continue recording your periods to calculate predictions.";
    return;
  }

  nextPeriodDisplay.textContent =
    PeriodWiseCycle.formatDate(predictions.nextPeriod);

  if (predictions.cyclePattern === "variable") {

    const lengths = predictions.recentCycleLengths;

    message.textContent =
      "Your recent cycles have varied between " +
      Math.min(...lengths) + " and " +
      Math.max(...lengths) +
      " days. Predictions may be less predictable.";

  } else if (
    predictions.cyclePattern === "relatively_consistent"
  ) {

    message.textContent =
      "Your recent cycles have been relatively consistent. Predictions are still estimates.";

  } else {

    message.textContent =
      "Keep recording your periods to help identify your cycle pattern.";

  }
}

async function loadCycleHistory() {
  const container = document.getElementById("cycleHistory");
  const accessMessage = document.getElementById("cycleHistoryAccessMessage");

  if (!container) return;

  try {
    const records = await PeriodWiseCycle.getHistory();

    updateHomeCycleOverview(records);
    
    container.innerHTML = "";

    if (records.length === 0) {
      container.textContent = "Your saved periods will appear here.";

      if (accessMessage) {
        accessMessage.textContent = "";
      }

      updateCycleOverview(null);
      return;
    }

    // Show only the latest 3 cycles in the free tracker.
    const visibleRecords = records.slice(0, 3);

    visibleRecords.forEach(function (record) {
      createHistoryEntry(
        container,
        formatDate(record.startDate),
        record.periodLength + " period days · " +
        record.cycleLength + " cycle days",
        "cycleRecords",
        record.id
      );
    });

    // Inform users when older records are available.
    const olderRecordsCount = records.length - visibleRecords.length;

    if (accessMessage) {
      if (olderRecordsCount > 0) {
        accessMessage.textContent =
          olderRecordsCount +
          " older cycle record(s) are saved. Subscribe to Cycle History Reports to access your complete history and download your report.";
      } else {
        accessMessage.textContent =
          "Your latest 3 cycles are displayed here.";
      }
    }

    try {
  updateCycleOverview(records[0], records);
} catch (predictionError) {
  console.error("Cycle prediction error:", predictionError);
}

  } catch (error) {
    console.error("Cycle history error:", error);
    container.textContent = "Unable to load your period history.";
  }
}

  
function updateCycleOverview(record, history = []) {

  const nextPeriodDisplay =
    document.getElementById("nextPeriodDisplay");

  const fertileWindowDisplay =
    document.getElementById("fertileWindowDisplay");

  const ovulationDisplay =
    document.getElementById("ovulationDisplay");

  const periodStatusMessage =
    document.getElementById("periodStatusMessage");

  if (!nextPeriodDisplay || !fertileWindowDisplay) return;

  if (!record) {

    nextPeriodDisplay.textContent = "Not available";
    fertileWindowDisplay.textContent = "Not available";

    if (ovulationDisplay) {
      ovulationDisplay.textContent = "Not available";
    }

    if (periodStatusMessage) {
      periodStatusMessage.textContent = "";
    }

    return;
  }

  const predictions =
    PeriodWiseCycle.calculatePredictions(record, history);

  if (!predictions) return;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expectedDate = new Date(predictions.nextPeriod);
  expectedDate.setHours(0, 0, 0, 0);

  nextPeriodDisplay.textContent =
    PeriodWiseCycle.formatDate(predictions.nextPeriod);

  if (periodStatusMessage) {

    periodStatusMessage.replaceChildren();

    if (expectedDate <= today) {

      const overdueDays = Math.round(
        (today - expectedDate) / (1000 * 60 * 60 * 24)
      );

      const message = document.createElement("p");

      message.textContent = overdueDays > 0
        ? "Your period is approximately " + overdueDays +
          " day(s) overdue. Has it started?"
        : "Your period is expected today. Did it start today?";

      periodStatusMessage.appendChild(message);

      const buttonContainer = document.createElement("div");
      buttonContainer.className = "cycle-confirmation-buttons";

      const yesButton = document.createElement("button");
      yesButton.type = "button";
      yesButton.className = "primary-button";
      yesButton.textContent = "YES";

      const noButton = document.createElement("button");
      noButton.type = "button";
      noButton.className = "secondary-button";
      noButton.textContent = "NO";

      yesButton.addEventListener("click", function () {

        const cycleForm =
          document.getElementById("cycleForm");

        const periodStart =
          document.getElementById("periodStart");

        const cycleMessage =
          document.getElementById("cycleMessage");

        if (!cycleForm || !periodStart) return;

        // Prepare the actual period start date.
const todayString =
  today.getFullYear() + "-" +
  String(today.getMonth() + 1).padStart(2, "0") + "-" +
  String(today.getDate()).padStart(2, "0");

periodStart.max = todayString;

if (overdueDays === 0) {

  // Expected period is today.
  periodStart.value = todayString;

  if (cycleMessage) {
    cycleMessage.textContent =
      "Please confirm that bleeding actually started today. You can change the date if necessary.";
  }

} else {

  // The user may have started bleeding before opening the app.
  periodStart.value = "";

  if (cycleMessage) {
    cycleMessage.textContent =
      "When did your bleeding actually begin? Enter the first day of bleeding, not today's date unless bleeding started today.";
  }
}

        cycleForm.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });

        periodStart.focus();
      });

      noButton.addEventListener("click", function () {

        periodStatusMessage.replaceChildren();

        const response = document.createElement("p");
        response.textContent =
          "Thank you for confirming. Wait until your period actually starts before recording a new period. Your existing records and predictions have not been changed.";

        periodStatusMessage.appendChild(response);
      });

      buttonContainer.appendChild(yesButton);
      buttonContainer.appendChild(noButton);

      periodStatusMessage.appendChild(buttonContainer);

    } else {

      periodStatusMessage.textContent =
        "Based on your recent cycle records. Your next period is estimated, not confirmed.";

    }
  }

  // Display a message explaining the detected cycle pattern.
  if (periodStatusMessage) {

    const patternMessage = document.createElement("p");

    if (predictions.cyclePattern === "variable") {

      const lengths = predictions.recentCycleLengths;

      const shortest = Math.min(...lengths);
      const longest = Math.max(...lengths);

      patternMessage.textContent =
        "Your recent cycles have varied between " +
        shortest + " and " + longest +
        " days. Your next period and ovulation dates may be less predictable.";

    } else if (
      predictions.cyclePattern === "relatively_consistent"
    ) {

      patternMessage.textContent =
        "Your recent cycles have been relatively consistent. Remember that period and ovulation predictions are estimates.";

    } else {

      patternMessage.textContent =
        "More recorded cycles are needed to assess your cycle pattern.";

    }

    periodStatusMessage.appendChild(patternMessage);
  }

  fertileWindowDisplay.textContent =
    PeriodWiseCycle.formatDate(predictions.fertileStart) +
    " – " +
    PeriodWiseCycle.formatDate(predictions.fertileEnd);

  if (ovulationDisplay) {
    ovulationDisplay.textContent =
      PeriodWiseCycle.formatDate(predictions.ovulation);
  }

}


// =====================================
// 5. BBT TRACKER
// =====================================

const bbtForm =
document.getElementById("bbtForm");

const bbtDate =
document.getElementById("bbtDate");

const bbtTemperature =
document.getElementById("bbtTemperature");

const bbtUnit =
document.getElementById("bbtUnit");

const bbtNotes =
document.getElementById("bbtNotes");

if (bbtDate) {
bbtDate.max = new Date().toLocaleDateString("en-CA");
}

if (bbtForm) {

bbtForm.addEventListener("submit", async function (event) {

  event.preventDefault();

  setMessage("bbtMessage", "Saving temperature...");

  try {

    await PeriodWiseFertility.saveBBT(
      bbtDate.value,
      bbtTemperature.value,
      bbtUnit.value,
      bbtNotes.value
    );

    setMessage(
      "bbtMessage",
      "Your BBT reading has been saved."
    );

    bbtForm.reset();

    await loadBBTHistory();

  } catch (error) {

    console.error("BBT saving error:", error);

    setMessage(
      "bbtMessage",
      error.message || "Unable to save BBT reading."
    );

  }

});

}


async function loadBBTHistory() {

  const container =
    document.getElementById("bbtHistory");

  const accessMessage =
    document.getElementById("bbtHistoryAccessMessage");

  if (!container) return;

  try {

    const records =
      await PeriodWiseFertility.getBBT();

    container.innerHTML = "";

    if (records.length === 0) {

      container.textContent =
        "Your temperature records will appear here.";

      if (accessMessage) {
        accessMessage.textContent = "";
      }

      return;
    }

    // Show only the latest 7 BBT readings.
    const visibleRecords = records.slice(0, 7);

    visibleRecords.forEach(function (record) {

      createHistoryEntry(
        container,
        formatDate(record.date),
        record.temperature + " °" + record.unit +
        (record.notes ? " · " + record.notes : ""),
        "bbtRecords",
        record.id
      );

    });

    const olderRecordsCount =
      records.length - visibleRecords.length;

    if (accessMessage) {

      if (olderRecordsCount > 0) {

        accessMessage.textContent =
          olderRecordsCount +
          " older BBT record(s) are saved. Subscribe to Fertility Records & Reports to access and download your complete fertility history.";

      } else {

        accessMessage.textContent =
          "Your latest 7 BBT readings are displayed here.";

      }

    }

  } catch (error) {

    console.error("BBT history error:", error);

    container.textContent =
      "Unable to load BBT history.";

  }

}


// =====================================
// 6. LH OVULATION TEST TRACKER
// =====================================

const lhForm =
document.getElementById("lhForm");

const lhDate =
document.getElementById("lhDate");

const lhResult =
document.getElementById("lhResult");

const lhNotes =
document.getElementById("lhNotes");

if (lhDate) {
lhDate.max = new Date().toLocaleDateString("en-CA");
}

if (lhForm) {

lhForm.addEventListener("submit", async function (event) {

  event.preventDefault();

  setMessage("lhMessage", "Saving LH result...");

  try {

    await PeriodWiseFertility.saveLH(
      lhDate.value,
      lhResult.value,
      lhNotes.value
    );

    setMessage(
      "lhMessage",
      "Your LH test result has been saved."
    );

    lhForm.reset();

    await loadLHHistory();

  } catch (error) {

    console.error("LH saving error:", error);

    setMessage(
      "lhMessage",
      error.message || "Unable to save LH result."
    );

  }

});

}


async function loadLHHistory() {

  const container =
    document.getElementById("lhHistory");

  const accessMessage =
    document.getElementById("lhHistoryAccessMessage");

  if (!container) return;

  try {

    const records =
      await PeriodWiseFertility.getLH();

    container.innerHTML = "";

    if (records.length === 0) {

      container.textContent =
        "Your LH test records will appear here.";

      if (accessMessage) {
        accessMessage.textContent = "";
      }

      return;
    }

    // Show only the latest 7 LH test records.
    const visibleRecords = records.slice(0, 7);

    visibleRecords.forEach(function (record) {

      createHistoryEntry(
        container,
        formatDate(record.date),
        "Test result: " + record.result +
        (record.notes ? " · " + record.notes : ""),
        "lhRecords",
        record.id
      );

    });

    const olderRecordsCount =
      records.length - visibleRecords.length;

    if (accessMessage) {

      if (olderRecordsCount > 0) {

        accessMessage.textContent =
          olderRecordsCount +
          " older LH test record(s) are saved. Subscribe to Fertility Records & Reports to access and download your complete fertility history.";

      } else {

        accessMessage.textContent =
          "Your latest 7 LH test records are displayed here.";

      }

    }

  } catch (error) {

    console.error("LH history error:", error);

    container.textContent =
      "Unable to load LH history.";

  }

}


  
// =====================================
// PREGNANCY TEST FORM
// =====================================

const pregnancyTestForm =
  document.getElementById("pregnancyTestForm");

const pregnancyTestDate =
  document.getElementById("pregnancyTestDate");

const pregnancyTestResult =
  document.getElementById("pregnancyTestResult");

const pregnancyTestNotes =
  document.getElementById("pregnancyTestNotes");

if (pregnancyTestDate) {
  pregnancyTestDate.max =
    new Date().toLocaleDateString("en-CA");
}

if (pregnancyTestForm) {

  pregnancyTestForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    setMessage(
      "pregnancyTestMessage",
      "Saving pregnancy test..."
    );

    try {

      await PeriodWiseFertility.savePregnancyTest(
        pregnancyTestDate.value,
        pregnancyTestResult.value,
        pregnancyTestNotes.value
      );

      setMessage(
        "pregnancyTestMessage",
        "Your pregnancy test result has been saved."
      );

      pregnancyTestForm.reset();

      await loadPregnancyTestHistory();

    } catch (error) {

      console.error("Pregnancy test saving error:", error);

      setMessage(
        "pregnancyTestMessage",
        error.message || "Unable to save pregnancy test."
      );

    }

  });

}

  
async function loadPregnancyTestHistory() {

  const container =
    document.getElementById("pregnancyTestHistory");

  const accessMessage =
    document.getElementById("pregnancyTestHistoryAccessMessage");

  if (!container) return;

  try {

    const records =
      await PeriodWiseFertility.getPregnancyTests();

    container.innerHTML = "";

    if (records.length === 0) {

      container.textContent =
        "Your pregnancy test records will appear here.";

      if (accessMessage) {
        accessMessage.textContent = "";
      }

      return;
    }

    // Show only the latest 7 pregnancy test records.
    const visibleRecords = records.slice(0, 7);

    visibleRecords.forEach(function (record) {

      createHistoryEntry(
        container,
        formatDate(record.date),
        "Test result: " + record.result +
        (record.notes ? " · " + record.notes : ""),
        "pregnancyTests",
        record.id
      );

    });

    const olderRecordsCount =
      records.length - visibleRecords.length;

    if (accessMessage) {

      if (olderRecordsCount > 0) {

        accessMessage.textContent =
          olderRecordsCount +
          " older pregnancy test record(s) are saved. Subscribe to Fertility Records & Reports to access and download your complete fertility history.";

      } else {

        accessMessage.textContent =
          "Your latest 7 pregnancy test records are displayed here.";

      }

    }

  } catch (error) {

    console.error("Pregnancy test history error:", error);

    container.textContent =
      "Unable to load pregnancy test history.";

  }

}



// =====================================
// 7. CERVICAL MUCUS TRACKER
// =====================================

const mucusForm =
document.getElementById("mucusForm");

const mucusDate =
document.getElementById("mucusDate");

const mucusObservation =
document.getElementById("mucusObservation");

const mucusNotes =
document.getElementById("mucusNotes");

if (mucusDate) {
mucusDate.max = new Date().toLocaleDateString("en-CA");
}

if (mucusForm) {

mucusForm.addEventListener("submit", async function (event) {

  event.preventDefault();

  setMessage(
    "mucusMessage",
    "Saving your observation..."
  );

  try {

    await PeriodWiseFertility.saveMucus(
      mucusDate.value,
      mucusObservation.value,
      mucusNotes.value
    );

    setMessage(
      "mucusMessage",
      "Your cervical mucus observation has been saved."
    );

    mucusForm.reset();

    await loadFertilityHistory();

  } catch (error) {

    console.error("Mucus saving error:", error);

    setMessage(
      "mucusMessage",
      error.message || "Unable to save observation."
    );

  }

});

}

// =====================================
// 8. OVULATION OBSERVATIONS
// =====================================

const ovulationForm =
document.getElementById("ovulationForm");

const ovulationDate =
document.getElementById("ovulationDate");

const ovulationNotes =
document.getElementById("ovulationNotes");

const ovulationOther =
document.getElementById("ovulationOther");

if (ovulationDate) {
  ovulationDate.max =
    new Date().toLocaleDateString("en-CA");
}

if (ovulationForm) {

  ovulationForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    setMessage(
      "ovulationMessage",
      "Saving your observation..."
    );

    try {

      const selectedOptions = Array.from(
        ovulationForm.querySelectorAll(
          'input[name="ovulationSigns"]:checked'
        )
      ).map(input => input.value);

      if (selectedOptions.length === 0) {
        throw new Error("Please select an observation.");
      }

      const observation = selectedOptions
        .filter(option => option !== "Other")
        .concat(
          selectedOptions.includes("Other") &&
          ovulationOther.value.trim()
            ? [ovulationOther.value.trim()]
            : []
        )
        .join(", ");

      if (!observation) {
        throw new Error("Please describe your observation.");
      }

      await PeriodWiseFertility.saveOvulation(
        ovulationDate.value,
        observation,
        ovulationNotes.value
      );

      setMessage(
        "ovulationMessage",
        "Your ovulation observation has been saved."
      );

      ovulationForm.reset();

      await loadFertilityHistory();

    } catch (error) {

      console.error("Ovulation saving error:", error);

      setMessage(
        "ovulationMessage",
        error.message || "Unable to save observation."
      );

    }

  });

}



// =====================================
// 9. FERTILITY OBSERVATION HISTORY
// =====================================

async function loadFertilityHistory() {

  const container =
    document.getElementById("fertilityHistory");

  const accessMessage =
    document.getElementById("fertilityHistoryAccessMessage");

  if (!container) return;

  try {

    const records =
      await PeriodWiseFertility.getObservations();

    container.innerHTML = "";

    if (records.length === 0) {

      container.textContent =
        "Your fertility observations will appear here.";

      if (accessMessage) {
        accessMessage.textContent = "";
      }

      return;
    }

    // Show only the latest 7 observations.
    const visibleRecords = records.slice(0, 7);

    visibleRecords.forEach(function (record) {

      const title =
  record.category === "cervical-mucus"
    ? "Cervical mucus · " + record.observation
    : "Ovulation observation · " + record.observation;

const details = record.notes || "";

      createHistoryEntry(
        container,
        formatDate(record.date) + " · " + title,
        details,
        "symptomRecords",
        record.id
      );

    });

    const olderRecordsCount =
      records.length - visibleRecords.length;

    if (accessMessage) {

      if (olderRecordsCount > 0) {

        accessMessage.textContent =
          olderRecordsCount +
          " older fertility observation(s) are saved. Subscribe to Fertility Records & Reports to access and download your complete fertility history.";

      } else {

        accessMessage.textContent =
          "Your latest 7 fertility observations are displayed here.";

      }

    }

  } catch (error) {

    console.error("Fertility history error:", error);

    container.textContent =
      "Unable to load fertility history.";

  }

}


// =====================================
// 10. LOAD SAVED INFORMATION
// =====================================

await loadCycleHistory();

await loadBBTHistory();

await loadLHHistory();

await loadFertilityHistory();

await loadPregnancyTestHistory();

// =====================================
// 11. SERVICE WORKER
// =====================================

if ("serviceWorker" in navigator) {

window.addEventListener("load", function () {

  navigator.serviceWorker.register("./service-worker.js")
    .then(function () {
      console.log("PeriodWise offline service registered.");
    })
    .catch(function (error) {
      console.error("Offline setup failed:", error);
    });

});

}

});
