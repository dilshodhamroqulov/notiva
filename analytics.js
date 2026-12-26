// Analytics engine: computes monthly, weekly, daily, streak, time-of-day, and most-effective-day metrics
(function () {
  function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
  }

  function getWeekIndex(day) {
    // Days 1-7 => 0, 8-14 => 1, 15-21 => 2, 22-28 => 3, 29-31 => 4
    return Math.min(4, Math.floor((day - 1) / 7));
  }

  function getPeriodFromTime(timeStr) {
    const hour = parseInt((timeStr || '09:00').split(':')[0], 10);
    if (hour < 12) return 'morning';
    if (hour < 17) return 'afternoon';
    return 'evening';
  }

  function computeAnalytics(state) {
    const year = state.selectedYear;
    const month = state.selectedMonth;
    const daysCount = getDaysInMonth(year, month);
    const habits = state.habits || [];
    const habitCount = habits.length;
    const todayKey = window.Store.getTodayKey();
    const now = new Date();
    const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;
    const isPastMonth = year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth());
    const cutoffDay = isCurrentMonth ? now.getDate() : (isPastMonth ? daysCount : 0);

    // 1. Daily stats (1..daysCount)
    const daily = [];
    for (let d = 1; d <= daysCount; d++) {
      const dateObj = new Date(year, month, d);
      const dateKey = window.Store.toDateKey(year, month, d);
      const weekday = dateObj.getDay(); // 0=Sun..6=Sat
      const weekIndex = getWeekIndex(d);
      let done = 0;
      habits.forEach((h) => {
        if (state.completions[h.id] && state.completions[h.id][dateKey]) done++;
      });
      const pct = habitCount > 0 ? Math.round((done / habitCount) * 100) : 0;

      // Schedule stats for this day
      const schedItems = window.Store.getScheduleItemsForDate(dateKey);
      let schedDone = 0;
      schedItems.forEach((item) => {
        if (state.scheduleDone[dateKey] && state.scheduleDone[dateKey][item.id]) schedDone++;
      });

      daily.push({
        day: d,
        dateKey,
        weekday,
        weekIndex,
        done,
        total: habitCount,
        pct,
        schedDone,
        schedTotal: schedItems.length,
        isToday: dateKey === todayKey,
        isFuture: dateKey > todayKey
      });
    }

    // 2. Weekly stats (5 groups: 1-7, 8-14, 15-21, 22-28, 29-31)
    const weeks = [];
    for (let w = 0; w < 5; w++) {
      const startDay = w * 7 + 1;
      if (startDay > daysCount) break;
      const endDay = Math.min(daysCount, (w + 1) * 7);
      const weekDays = daily.slice(startDay - 1, endDay);
      const done = weekDays.reduce((s, x) => s + x.done, 0);
      const possible = weekDays.length * habitCount;
      const pct = possible > 0 ? Math.round((done / possible) * 100) : 0;
      const activeDays = weekDays.filter((x) => x.done > 0).length;

      // Also compute average % across elapsed/active days in that week for fairer comparison
      const evalDays = weekDays.filter((x) => x.done > 0 || x.day <= cutoffDay);
      const activeAvgPct = evalDays.length > 0
        ? Math.round(evalDays.reduce((s, x) => s + x.pct, 0) / evalDays.length)
        : 0;

      weeks.push({
        index: w,
        labelNum: w + 1,
        startDay,
        endDay,
        days: weekDays,
        done,
        possible,
        pct,
        activeDays,
        activeAvgPct,
        color: window.Store.WEEK_COLORS[w]
      });
    }

    // 3. Per-habit stats (done, left, pct, current streak, best streak)
    const habitStats = habits.map((h) => {
      let done = 0;
      let bestStreak = 0;
      let running = 0;

      for (let d = 1; d <= daysCount; d++) {
        const dk = window.Store.toDateKey(year, month, d);
        const isDone = Boolean(state.completions[h.id] && state.completions[h.id][dk]);
        if (isDone) {
          done++;
          running++;
          if (running > bestStreak) bestStreak = running;
        } else {
          running = 0;
        }
      }

      // Current streak: count backwards from today (if current month) or last active day
      let currentStreak = 0;
      const startBackDay = isCurrentMonth ? now.getDate() : daysCount;
      // Allow today not yet checked if yesterday was checked
      let checkDay = startBackDay;
      const todayDone = checkDay >= 1 && Boolean(state.completions[h.id] && state.completions[h.id][window.Store.toDateKey(year, month, checkDay)]);
      if (!todayDone && isCurrentMonth && checkDay > 1) {
        checkDay--;
      }
      while (checkDay >= 1) {
        const dk = window.Store.toDateKey(year, month, checkDay);
        if (state.completions[h.id] && state.completions[h.id][dk]) {
          currentStreak++;
          checkDay--;
        } else {
          break;
        }
      }

      const goal = Math.min(daysCount, Math.max(1, h.goal || daysCount));
      const left = Math.max(0, goal - done);
      const pct = Math.min(100, Math.round((done / goal) * 100));

      return {
        ...h,
        done,
        goal,
        left,
        pct,
        currentStreak,
        bestStreak
      };
    });

    // Top 10 habits sorted by pct desc, then done desc
    const topHabits = [...habitStats]
      .sort((a, b) => b.pct - a.pct || b.done - a.done)
      .slice(0, 10);

    // 4. Overall monthly totals (based on user's actual habit goals, clamped to 100%)
    const totalDone = daily.reduce((s, d) => s + d.done, 0);
    const totalGoal = habitStats.reduce((s, h) => s + h.goal, 0);
    const totalPossible = daysCount * habitCount;
    const totalRemaining = Math.max(0, totalGoal - totalDone);
    const overallPct = totalGoal > 0 ? Math.min(100, Number(((totalDone / totalGoal) * 100).toFixed(1))) : 0;

    // 5. Effectiveness by Day of Week (Mon=0 .. Sun=6)
    // Only consider days that have elapsed (<= cutoffDay) OR have checkmarks so future empty days don't drag averages down
    const monFirstOrder = [1, 2, 3, 4, 5, 6, 0]; // JS getDay(): 1=Mon ... 6=Sat, 0=Sun
    const weekdayStats = monFirstOrder.map((jsDay, monIdx) => {
      const matchingDays = daily.filter((d) => d.weekday === jsDay && (d.done > 0 || d.day <= cutoffDay));
      const activeCount = matchingDays.filter((d) => d.done > 0).length;
      const totalDayDone = matchingDays.reduce((s, d) => s + d.done, 0);
      const avgPct = matchingDays.length > 0
        ? Math.round(matchingDays.reduce((s, d) => s + d.pct, 0) / matchingDays.length)
        : 0;
      return {
        jsDay,
        monIdx,
        avgPct,
        daysSampled: matchingDays.length,
        activeCount,
        totalDone: totalDayDone
      };
    });

    const sampledWeekdays = weekdayStats.filter((w) => w.daysSampled > 0 && w.totalDone > 0);
    let bestWeekday = null;
    let weakestWeekday = null;
    if (sampledWeekdays.length > 0) {
      bestWeekday = [...sampledWeekdays].sort((a, b) => b.avgPct - a.avgPct || b.totalDone - a.totalDone)[0];
      const allEvaluated = weekdayStats.filter((w) => w.daysSampled > 0);
      weakestWeekday = [...allEvaluated].sort((a, b) => a.avgPct - b.avgPct || a.totalDone - b.totalDone)[0];
    }

    // 6. Best single day of month
    const activeDaily = daily.filter((d) => d.done > 0);
    let bestSingleDay = null;
    if (activeDaily.length > 0) {
      bestSingleDay = [...activeDaily].sort((a, b) => b.pct - a.pct || b.done - a.done || b.day - a.day)[0];
    }

    // 7. Best week of month
    const activeWeeks = weeks.filter((w) => w.done > 0);
    let bestWeek = null;
    if (activeWeeks.length > 0) {
      bestWeek = [...activeWeeks].sort((a, b) => b.activeAvgPct - a.activeAvgPct || b.done - a.done)[0];
    }

    // 8. Time-of-day effectiveness (morning, afternoon, evening)
    const periods = ['morning', 'afternoon', 'evening'];
    const evaluatedDaysCount = Math.max(1, daily.filter((d) => d.done > 0 || d.day <= cutoffDay).length);
    const timeOfDayStats = periods.map((period) => {
      const pHabits = habitStats.filter((h) => (h.timeSlot || 'morning') === period);
      const pDone = pHabits.reduce((s, h) => s + h.done, 0);
      const pPossible = pHabits.length * evaluatedDaysCount;
      const pct = pPossible > 0 ? Math.min(100, Math.round((pDone / pPossible) * 100)) : 0;
      return {
        period,
        habitCount: pHabits.length,
        done: pDone,
        pct
      };
    });

    const bestTimeOfDay = timeOfDayStats.some((p) => p.done > 0)
      ? [...timeOfDayStats].sort((a, b) => b.pct - a.pct || b.done - a.done)[0]
      : null;

    // 9. Today's progress
    const todayEntry = daily.find((d) => d.isToday) || null;

    // 10. Momentum: compare latest 2 active weeks
    let momentumDiff = null;
    if (activeWeeks.length >= 2) {
      const latest = activeWeeks[activeWeeks.length - 1];
      const prev = activeWeeks[activeWeeks.length - 2];
      momentumDiff = latest.activeAvgPct - prev.activeAvgPct;
    }

    // 11. Best streak habit
    const topStreakHabit = habitStats.some((h) => h.bestStreak > 0)
      ? [...habitStats].sort((a, b) => b.bestStreak - a.bestStreak || b.currentStreak - a.currentStreak)[0]
      : null;

    return {
      year,
      month,
      daysCount,
      habitCount,
      daily,
      weeks,
      habitStats,
      topHabits,
      totalDone,
      totalGoal,
      totalPossible,
      totalRemaining,
      overallPct,
      weekdayStats,
      bestWeekday,
      weakestWeekday,
      bestSingleDay,
      bestWeek,
      timeOfDayStats,
      bestTimeOfDay,
      todayEntry,
      momentumDiff,
      topStreakHabit
    };
  }

  window.Analytics = {
    getDaysInMonth,
    getWeekIndex,
    getPeriodFromTime,
    computeAnalytics
  };
})();
