// Every text of the app in Spanish. `en.js` has the same keys, and explains them.
//
// It speaks to the user as "tú", and avoids words that change with their gender.

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const capital = (text) => text[0].toUpperCase() + text.slice(1);
const short = (name) => name.slice(0, 3);
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const days = (n) => count(n, 'día', 'días');
const sessions = (n) => count(n, 'sesión', 'sesiones');
// "a la 1:15", but "a las 2:15".
const atTime = (time) => `${time.startsWith('1:') ? 'a la' : 'a las'} ${time}`;
const started = (n) => (n === 1 ? 'empezó' : 'empezaron');

// The time stays on one line: the spaces in it don't break.
function mins(total) {
  if (total < 60) return `${total}\u00a0min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m > 0 ? `${h}\u00a0h\u00a0${m}\u00a0min` : `${h}\u00a0h`;
}

const allHigh = (best, total) =>
  `${best} de ${total} sesiones ${best === 1 ? 'tuvo' : 'tuvieron'} 4 o 5 en todo`;

export default {
  common: {
    cancel: 'Cancelar',
    save: 'Guardar',
    delete: 'Eliminar',
    back: 'Volver',
    close: 'Cerrar',
    done: 'Listo',
    previousMonth: 'Mes anterior',
    nextMonth: 'Mes siguiente',
  },

  format: {
    weekdaysShort: WEEKDAYS.map((name) => capital(short(name))),
    weekday: (day) => WEEKDAYS[day],
    month: (month) => capital(MONTHS[month]),
    monthYear: (month, year) => `${capital(MONTHS[month])} de ${year}`,
    day: (date) => `${date.getDate()} ${short(MONTHS[date.getMonth()])}`,
    weekdayDay: (date) =>
      `${capital(short(WEEKDAYS[date.getDay()]))} ${date.getDate()} ${short(MONTHS[date.getMonth()])}`,
    longDay: (date) =>
      `${capital(WEEKDAYS[date.getDay()])}, ${date.getDate()} de ${MONTHS[date.getMonth()]}`,
    time: (date) => `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`,
    is24Hour: true,
    locale: 'es-ES',
    mins,
    days,
    score: (value) => value.toFixed(1).replace('.', ','),
  },

  language: {
    title: 'Idioma',
    choose: 'Elige tu idioma',
    chooseInOther: 'Choose your language',
    continue: 'Continuar',
    later: 'Puedes cambiarlo después desde el inicio.',
    note: 'Las instrucciones guiadas siguen en inglés.',
  },

  splash: { tagline: 'Temporizador de meditación' },

  download: {
    title: 'Preparando tus meditaciones…',
    once: 'Solo ocurre una vez.',
    progress: (done, total) => `${done} de ${total}`,
    retry: 'Reintentar',
    errors: {
      check: 'No se pudieron comprobar tus meditaciones',
      all: 'No se pudieron descargar tus meditaciones',
      some: 'No se pudieron descargar algunas meditaciones',
    },
  },

  home: {
    greeting: (hour) => {
      if (hour < 12) return 'Buenos días,';
      if (hour < 20) return 'Buenas tardes,';
      return 'Buenas noches,';
    },
    still: 'encuentra la calma.',
    tagline: 'Tu práctica te espera',
    // Shorter than in English, to leave room for the buttons beside it.
    dayStreak: (n) => (n === 1 ? 'día' : 'días'),
    statistics: 'Estadísticas',
    timers: 'Tus temporizadores',
    new: 'Nuevo',
    newTimer: 'Nuevo temporizador',
    firstTimer: 'Guarda tu primer temporizador',
    firstTimerHint: 'Ponle nombre a un tiempo que uses a menudo',
    custom: 'Personalizado',
    customHint: 'Solo por esta vez',
    guided: 'Guiadas',
    guidedHint: 'Con audio',
    editTimer: (name) => `Editar ${name}`,
    begin: (minutes) => `Empezar ${minutes} min`,
    beginTimer: (name, minutes) => `Empezar ${name}, ${minutes} min`,
    addPast: 'Añadir una meditación pasada',
  },

  timer: {
    titles: {
      custom: 'Tiempo personalizado',
      new: 'Nuevo temporizador',
      edit: 'Editar temporizador',
    },
    name: 'Nombre del temporizador',
    namePlaceholder: 'Nombre, por ejemplo Mañana',
    preparation: 'Preparación',
    preparationHint: 'Entra en la quietud',
    meditation: 'Meditación',
    meditationHint: 'Práctica de jhanna',
    sec: 's',
    startBell: 'Campana inicial',
    endBell: 'Campana final',
    saveAs: 'Guardar con nombre',
    beginOnce: 'Empezar',
    deleteTitle: (name) => `¿Eliminar "${name}"?`,
    deleteText: 'Tus sesiones pasadas se conservan.',
    decrease: (label) => `Reducir ${label}`,
    increase: (label) => `Aumentar ${label}`,
    edit: (label) => `Editar ${label}`,
  },

  bells: {
    Aguda: 'Aguda',
    Grave: 'Grave',
    Larga: 'Larga',
    Media: 'Media',
    Suave: 'Suave',
    None: 'Ninguna',
  },

  guided: {
    title: 'Meditaciones guiadas',
    begin: 'Empezar sesión',
    shortInstructions: 'Instrucciones cortas (en inglés)',
    longInstructions: 'Instrucciones largas (en inglés)',
    chanting: (day) => `Cantos del día ${day}`,
    prepMinutes: (n) => `${n} min de preparación`,
    prepSeconds: (n) => `${n} s de preparación`,
    errorTitle: 'Audio no disponible',
    errorText: 'No se pudo leer la duración del audio. Inténtalo de nuevo.',
  },

  session: {
    preparation: 'Preparación',
    meditation: 'Meditación',
    remaining: 'RESTANTE',
    paused: 'en pausa',
    pause: 'Pausar',
    resume: 'Seguir',
    stop: 'Parar',
    endTitle: '¿Terminar la sesión?',
    endText: 'Tu progreso en esta sesión se guardará.',
    save: 'Guardar sesión',
    saveWithExtra: 'Guardar con tiempo extra',
    saveWithoutExtra: 'Guardar sin tiempo extra',
    discard: 'Descartar sesión',
    continue: 'Continuar',
    discardTitle: '¿Descartar la sesión?',
    discardText: 'Esta sesión no se guardará. No se puede deshacer.',
    discardConfirm: 'Descartar',
    discardCancel: 'Conservarla',
  },

  saveAlert: {
    title: 'Sesión no guardada',
    text: 'Tu teléfono no pudo guardar esta sesión. Libera espacio e inténtalo de nuevo antes de cerrar la app.',
    continue: 'Continuar',
    retry: 'Reintentar',
  },

  complete: {
    title: 'Sesión completada',
    addedTitle: 'Meditación añadida',
    text: 'Bien hecho. Llévate esta calma contigo.',
    duration: 'Duración',
    streak: 'Racha',
    viewStatistics: 'Ver estadísticas',
    ratingsNotSaved:
      'Tu teléfono no pudo guardar estas puntuaciones. Libera espacio y toca aquí para reintentar.',
  },

  ratings: {
    focus: {
      name: 'Atención',
      question: '¿Te fue fácil mantener la atención?',
      low: 'Difícil',
      high: 'Fácil',
    },
    body: {
      name: 'Cuerpo',
      question: '¿Con cuánta claridad sentiste el cuerpo?',
      low: 'Poca',
      high: 'Mucha',
    },
    metta: { name: 'Metta', question: '¿Te fue fácil la metta?', low: 'Difícil', high: 'Fácil' },
    outOfFive: (score) => `${score} de 5`,
  },

  manual: {
    addTitle: 'Añadir una meditación',
    editTitle: 'Editar meditación',
    add: 'Añadir',
    startedAt: 'Hora de inicio',
    endedAt: (time) => `Terminó ${atTime(time)}`,
    startTime: (time) => `Hora de inicio, ${time}`,
    earlier: '15 minutos antes',
    later: '15 minutos después',
    length: 'Duración',
    lengthInMinutes: 'Duración en minutos',
    shorter: (n) => `${n} minutos menos`,
    longer: (n) => `${n} minutos más`,
    inFuture: (time) =>
      `Terminaría ${atTime(time)}, y esa hora aún no ha llegado. Elige una hora o un día anterior.`,
    overlap: (time, minutes, editing) =>
      `Ya tienes una meditación a esa hora: ${time}, ${minutes} min. ` +
      `Puedes ${editing ? 'guardar' : 'añadir'} esta de todos modos.`,
    deleteTitle: '¿Eliminar esta meditación?',
    deleteText: 'Ya no contará en tus estadísticas ni en tu racha.',
    day: 'Día',
    today: 'Hoy',
    yesterday: 'Ayer',
    otherDay: 'Otro día',
    hasSession: (day) => `${day}, tiene una sesión`,
    outline: 'Con borde: ya tienes una sesión ese día',
  },

  stats: {
    title: 'Tu práctica',
    currentStreak: (text) => `Racha actual: ${text}`,
    periods: { week: 'Semana', month: 'Mes', year: 'Año' },
    recent: 'Sesiones recientes',
    noSessions: 'Aún no hay sesiones.',
    seeAll: (n) => `Ver las ${n} sesiones`,
    allSessions: 'Todas las sesiones',
    editSession: (day, time, minutes) => `Editar ${day}, ${time}, ${minutes} min`,
    addedByHand: (time) => `${time}, añadida a mano`,
    standsOut: 'Lo que destaca',
    noInsights: 'Aquí verás patrones de tu práctica después de unas cuantas sesiones.',
    fromScores: 'De todas tus puntuaciones',
    missingScores: (n) =>
      `Cuando puntúes ${sessions(n)} más, la app empezará a buscar ` +
      'qué acompaña a una mejor atención, cuerpo y metta.',
    noPattern: (n) => `Sin un patrón claro aún (${n})`,
    howItFelt: 'Cómo te sentiste',
    howItFeltHint: (month) => `${month}, según lo que puntúas después de cada sesión`,
    scoreTile: (name, average, detail) => `${name}, promedio ${average ?? 'ninguno'}, ${detail}`,
    scoreDay: (month, day, label) => `${day} de ${month.toLowerCase()}, ${label}`,
    noSession: 'sin sesión',
    notScored: 'sin puntuar',
    outline: 'Con borde: sin puntuar',
  },

  chart: {
    minutes: 'min',
    thisWeek: 'Esta semana',
    lastWeek: 'Semana pasada',
    none: 'Nada aún',
    week: (summary) => `Minutos por día esta semana. ${summary}`,
    month: (name, time, n) => `Total acumulado de ${name.toLowerCase()}: ${time} en ${days(n)}`,
    year: (year, summary) => `Tiempo por mes en ${year}. ${summary}`,
  },

  review: {
    daysPractised: (n, total) => `${n} de ${total}`,
    daysPractisedLabel: 'días de práctica',
    averageLabel: 'promedio por sesión',
    longestLabel: 'sesión más larga',
    streakLabel: 'racha más larga',

    week: 'Esta semana hasta ahora',
    month: (month) => `${capital(MONTHS[month])} hasta ahora`,
    year: (year) => `${year} hasta ahora`,
    emptyWeek: 'Aún no hay sesiones esta semana',
    emptyMonth: (month) => `Aún no hay sesiones en ${MONTHS[month]}`,
    emptyYear: (year) => `Aún no hay sesiones en ${year}`,
    firstWeek: 'Tu primera semana de práctica',
    firstMonth: 'Tu primer mes de práctica',

    lastWeek: 'la semana pasada',
    lastWeekUntil: (weekday) => `la semana pasada hasta el ${WEEKDAYS[weekday]}`,
    inMonth: (month) => `en ${MONTHS[month]}`,
    monthUntilNow: (month) => `a estas alturas de ${MONTHS[month]}`,
    yearUntilNow: (year) => `a estas alturas de ${year}`,
    same: (reference) => `Igual que ${reference}`,
    more: (time, reference) => `${time} más que ${reference}`,
    less: (time, reference) => `${time} menos que ${reference}`,

    monthsOfPractice: (n) => `${count(n, 'mes', 'meses')} de práctica`,
    fullestMonth: (month, isCurrent, time) =>
      `${capital(MONTHS[month])} ${isCurrent ? 'es' : 'fue'} tu mes más completo, ${time}`,

    noScores: 'Sin puntuar aún',
    sessions,
    scoreInMonth: (score, month) => `${score} en ${short(MONTHS[month])}`,
  },

  // In Spanish "tarde" runs until sunset, so 5 PM on is "the end of the day".
  dayParts: {
    morning: { anchor: 'Las mañanas son tu ancla', when: 'por la mañana' },
    afternoon: { anchor: 'Las tardes son tu ancla', when: 'por la tarde' },
    evening: { anchor: 'El final del día es tu ancla', when: 'al final del día' },
    night: { anchor: 'Las madrugadas son tu ancla', when: 'de madrugada' },
  },

  insights: {
    started: (n, total, when) => `${n} de ${total} sesiones ${started(n)} ${when}`,
    lastWeekWas: (n, total) => `La semana pasada ${n === 1 ? 'fue' : 'fueron'} ${n} de ${total}.`,
    lastWeekEmpty: 'La semana pasada no hubo sesiones.',
    steady: 'La duración de tus sesiones es estable',
    longer: 'Tus sesiones son cada vez más largas',
    shorter: 'Tus sesiones son más cortas últimamente',
    lengthByMonth: (now, before, month) =>
      now === before
        ? `${now} min en promedio, igual que en ${MONTHS[month]}.`
        : `${now} min en promedio, frente a ${before} en ${MONTHS[month]}.`,
    lengthByYear: (now, before, since, from, to) =>
      `${now} min en promedio desde ${MONTHS[since]}, ${before} de ${MONTHS[from]} a ${MONTHS[to]}.`,
    ahead: 'Por delante de tu ritmo habitual',
    behind: 'Una semana más tranquila de lo habitual',
    onPace: 'Justo en tu ritmo habitual',
    usualPace: (time, weekday) => `Para el ${WEEKDAYS[weekday]} sueles llevar ${time}.`,
    todayFullest: 'Hoy es tu día más completo',
    wasFullest: (weekday) => `El ${WEEKDAYS[weekday]} fue tu día más completo`,
    minsAcross: (minutes, n) => `${minutes} min en ${sessions(n)}.`,
    isFullest: (weekday) => `El ${WEEKDAYS[weekday]} es tu día más completo`,
    typicalDay: (minutes, weekday) => `${minutes} min en un ${WEEKDAYS[weekday]} típico.`,
    daysInARow: (n) => `${n} días seguidos`,
    longestStreak: (from, to) => `Tu racha más larga, del ${from} al ${to}.`,
    longestSession: (minutes) => `Sesión más larga: ${minutes} min`,
    longestSessionDay: (weekday, day) => `${capital(WEEKDAYS[weekday])}, ${day}.`,
  },

  patterns: {
    higher: {
      focus: (when) => `Te concentras más ${when}`,
      body: (when) => `Sientes más el cuerpo ${when}`,
      metta: (when) => `La metta es más fácil ${when}`,
    },
    lower: {
      focus: (when) => `Te concentras menos ${when}`,
      body: (when) => `Sientes menos el cuerpo ${when}`,
      metta: (when) => `La metta es más difícil ${when}`,
    },
    // With "y", because the numbers already have commas in them.
    averages: (name, one, at, other, rest) => `${name}: ${one} ${at} y ${other} ${rest}.`,
    averagesAgain: (name, one, other) => `${name}: ${one} y ${other}.`,

    timeOfDay: {
      name: 'Momento del día',
      rest: 'en otros momentos',
      same: 'Tus puntuaciones son parecidas en todos los momentos del día.',
      unsure: 'Aún no se sabe si influye el momento del día.',
      needs: 'Hacen falta algunas sesiones puntuadas en dos momentos distintos del día.',
    },
    length: {
      name: 'Duración de la sesión',
      short: {
        when: 'en sesiones más cortas',
        at: (low) => `con menos de ${low} min`,
        rest: (low) => `a partir de ${low} min`,
      },
      middle: {
        when: (from, to) => `en sesiones de ${from} a ${to} min`,
        at: (from, to) => `de ${from} a ${to} min`,
        rest: 'en otras sesiones',
      },
      long: {
        when: 'en sesiones más largas',
        at: (high) => `a partir de ${high} min`,
        rest: (high) => `con menos de ${high} min`,
      },
      same: 'Tus puntuaciones son parecidas en sesiones cortas y largas.',
      unsure: 'Aún no se sabe si influye la duración.',
      needs: 'Hacen falta más sesiones puntuadas de distinta duración.',
    },
    regularity: {
      name: 'Regularidad',
      satBefore: { when: 'si meditaste el día anterior', at: 'tras meditar el día anterior' },
      dayOff: { when: 'tras un día de descanso', at: 'tras un día de descanso' },
      same: 'Tus puntuaciones son parecidas, hayas meditado o no el día anterior.',
      unsure: 'Aún no se sabe si influye un día de descanso.',
      needs: 'Hacen falta algunas sesiones puntuadas tras un día de descanso y otras sin él.',
    },
    dayOfWeek: {
      name: 'Día de la semana',
      on: (weekday) => `los ${WEEKDAYS[weekday]}${[0, 6].includes(weekday) ? 's' : ''}`,
      rest: 'los demás días',
      same: 'Tus puntuaciones son parecidas todos los días.',
      unsure: 'Aún no se sabe si influye el día.',
      needs: 'Hacen falta algunas semanas de sesiones puntuadas.',
    },
    trend: {
      name: 'Tendencia',
      thisWeek: 'esta semana',
      lastWeeks: (n) => `en las últimas ${n} semanas`,
      before: 'antes',
      rising: {
        focus: 'Tu atención está mejorando',
        body: 'Últimamente sientes más el cuerpo',
        metta: 'La metta te resulta cada vez más fácil',
      },
      falling: {
        focus: 'Tu atención ha bajado últimamente',
        body: 'Últimamente sientes menos el cuerpo',
        metta: 'Últimamente la metta te cuesta más',
      },
      same: 'Tus puntuaciones se han mantenido estables en las últimas semanas.',
      unsure: 'Aún no se sabe si tus puntuaciones están cambiando.',
      needs: 'Hacen falta algunas sesiones puntuadas en dos semanas distintas.',
    },
    focusAndMetta: {
      name: 'Atención y metta',
      together: 'La metta es más fácil cuando te concentras',
      opposite: 'La metta es más fácil cuando te cuesta concentrarte',
      detail: (high, low) => `Metta: ${high} cuando la atención es 4 o 5 y ${low} cuando es menor.`,
      same: 'Tu metta es parecida, te hayas concentrado o no.',
      unsure: 'Aún no se sabe si la atención y la metta van juntas.',
      needs: 'Hacen falta algunas sesiones con la atención alta y otras con la atención baja.',
    },
    bodyAndFocus: {
      name: 'Cuerpo y atención',
      together: 'Te concentras más cuando sientes el cuerpo',
      opposite: 'Te concentras más cuando sientes menos el cuerpo',
      detail: (high, low) => `Atención: ${high} cuando el cuerpo es 4 o 5 y ${low} cuando es menor.`,
      same: 'Tu atención es parecida, sientas mucho o poco el cuerpo.',
      unsure: 'Aún no se sabe si el cuerpo y la atención van juntos.',
      needs: 'Hacen falta algunas sesiones con el cuerpo alto y otras con el cuerpo bajo.',
    },
    best: {
      name: 'Tus mejores sesiones',
      needs: 'Hacen falta más sesiones con las tres puntuaciones.',
      none: 'Ninguna sesión ha tenido 4 o 5 en todo aún.',
      mostly: (when) => `Tus mejores sesiones suelen ser ${when}`,
      mostlyDetail: (best, total, inPart, when) =>
        `${allHigh(best, total)}, ${inPart === best ? 'todas' : `${inPart} de esas ${best}`} ${when}.`,
      longer: 'Tus mejores sesiones son las más largas',
      shorter: 'Tus mejores sesiones son las más cortas',
      lengthDetail: (best, total, bestMins, restMins) =>
        `${allHigh(best, total)}. Duran ${bestMins} min en promedio, y las demás ${restMins}.`,
      nothing: (best, total) => `${allHigh(best, total)}. Aún no hay nada claro que las distinga.`,
    },
    steadiness: {
      name: 'Estabilidad',
      changesMost: {
        focus: 'La atención es lo que más cambia entre sesiones',
        body: 'El cuerpo es lo que más cambia entre sesiones',
        metta: 'La metta es lo que más cambia entre sesiones',
      },
      steadiest: {
        focus: 'La atención es tu puntuación más estable',
        body: 'El cuerpo es tu puntuación más estable',
        metta: 'La metta es tu puntuación más estable',
      },
      detail: (one, others) =>
        `Cambia ${one} puntos en promedio de una sesión a la siguiente, y las demás ${others}.`,
      same: 'Tus puntuaciones cambian más o menos lo mismo entre sesiones.',
      unsure: 'Aún no se sabe si una puntuación cambia más que las demás.',
      needs: 'Hacen falta más sesiones puntuadas.',
    },
  },

  notifications: {
    sessionChannel: 'Sesión de meditación',
    reminderChannel: 'Recordatorio de racha',
    bellChannel: (bell) => `Campana – ${bell}`,
    preparing: 'Preparación',
    meditating: 'Meditando',
    paused: 'Sesión en pausa',
    begins: 'Tu meditación empieza ahora.',
    complete: 'Tu meditación ha terminado.',
  },

  reminders: {
    encouragement: [
      'Tu cojín te espera. Hasta cinco minutos cuentan.',
      '{n} días dedicándote un rato. ¿Te sientas hoy?',
      'El día se va apagando. Buen momento para sentarte.',
      '¿Un día ajetreado? Regálate unos minutos de calma antes de que termine.',
      'No hace falta una sesión perfecta. Solo siéntate.',
      'Lo perfecto es enemigo de lo bueno. Solo siéntate.',
    ],
    streak: [
      '{n} días seguidos. Mantén el ritmo con una sesión corta esta noche.',
      'Tu racha de {n} días sigue viva. Unos minutos bastan para mantenerla.',
      'Has construido {n} días de práctica. No dejes pasar el de hoy.',
      '{n} días no se logran por casualidad. Siéntate esta noche y serán {n+1}.',
      'Aún estás a tiempo de proteger tu racha de {n} días.',
    ],
    milestone: [
      'Esta noche puede ser el día {n+1}. Siéntate y llegarás.',
      'Una sesión esta noche y llegas a {n+1} días.',
    ],
  },

  permissions: {
    notNow: 'Ahora no',
    openSettings: 'Abrir ajustes',
    alarmsTitle: 'Permitir alarmas exactas',
    alarmsText:
      'Para que las campanas suenen siempre a tiempo, incluso con la pantalla apagada, permite que Jhanna programe alarmas exactas en la siguiente pantalla.',
    batteryTitle: 'Desactivar la optimización de batería',
    batteryText:
      'La optimización de batería puede retrasar o silenciar las campanas con la pantalla apagada. Para que suenen siempre, excluye a Jhanna de la optimización de batería en la siguiente pantalla.',
  },
};
