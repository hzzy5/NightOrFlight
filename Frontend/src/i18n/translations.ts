export type Language = 'de' | 'en'

export interface Translations {
  nav: {
    compare: string
    methodology: string
    about: string
    cta: string
    openMenu: string
    closeMenu: string
    toLight: string
    toDark: string
  }
  hero: {
    titleLine1: string
    titleLine2: string
    subline: string
  }
  mapSection: {
    heading: string
    description: string
  }
  searchPanel: {
    headingLine1: string
    headingLine2: string
    intro: string
    back: string
    startLabel: string
    startPlaceholder: string
    destinationLabel: string
    destinationPlaceholder: string
    stationsHeading: string
    noResults: string
    nearbyCount: (count: number, hasLocation: boolean) => string
    fromStation: (stationName: string) => string
    directConnectionsCount: (count: number) => string
    showRoute: (fromCity: string, toCity: string) => string
    departuresFrom: (stationName: string) => string
    nightTrainBadge: string
    directConnectionSummary: (duration: string) => string
    co2SavingsPrefix: string
    co2SavingsUnit: string
    clearSelection: string
  }
  map: {
    hintEmpty: string
    hintSelectLine: string
    selectedRouteLabel: string
    deselectRoute: string
    compareButton: string
    compareFlightTooltip: (fromIata: string, toIata: string) => string
    fullscreenOpen: string
    fullscreenClose: string
    zoomIn: string
    zoomOut: string
    locateMe: string
    attribution: string
    locationError: string
  }
  compare: {
    close: string
    title: string
    nightTrain: string
    flight: string
    directOvernight: string
    pureFlightTime: string
    indirectFlightNote: string
    travelTimeHeading: string
    sleepToggleLabel: string
    sleepToggleDesc: (hours: string) => string
    waitingToggleLabel: string
    waitingToggleDesc: (hours: string) => string
    co2Heading: string
    co2PerPkm: (grams: number) => string
    co2DiffVsFlight: (kg: string) => string
    bookTrain: string
    bookFlight: string
    hoursUnit: string
    hoursShort: string
    minutesShort: string
    distanceLabel: (km: string) => string
  }
  impact: {
    heading: string
    copy: string
    statCo2Label: string
    nightTrainLabel: string
    flightLabel: string
    sleepStatLabel: string
    sleepStatSub: string
  }
  openData: {
    heading: string
    copy: string
    linkLabel: string
    airportsLabel: string
  }
  methodology: {
    title: string
    groupCalculation: string
    groupData: string
    cardsCalculation: Array<{ badge: string; title: string; text: string }>
    cardsData: Array<{ badge: string; title: string; text: string }>
    liveStatsPrefix: (stations: number, routes: number) => string
    noteHeading: string
    noteCopy: string
    noteCta: string
  }
  about: {
    title: string
    intro: string
    team: Array<{ badge: string; name: string; role: string }>
    noteHeading: string
    noteCopy: string
    noteCta: string
  }
  footer: {
    tagline: string
    productHeading: string
    compareLink: string
    methodologyLink: string
    dataSourcesLink: string
    projectHeading: string
    githubLink: string
    teamLink: string
    copyright: string
    attribution: string
  }
}

export const TRANSLATIONS: Record<Language, Translations> = {
  de: {
    nav: {
      compare: 'Vergleich',
      methodology: 'Methodik & Daten',
      about: 'Über das Projekt',
      cta: 'Reise vergleichen',
      openMenu: 'Menü öffnen',
      closeMenu: 'Menü schließen',
      toLight: 'Tagansicht einschalten',
      toDark: 'Nachtansicht einschalten',
    },
    hero: {
      titleLine1: 'Nachtzug oder Flug?',
      titleLine2: 'Vergleiche deine Reise.',
      subline:
        'Finde heraus, wie Nachtzüge in Europa bei Reisezeit und CO₂ gegen das Flugzeug abschneiden.',
    },
    mapSection: {
      heading: 'Entdecke Nachtzüge in Europa.',
      description:
        'Wähle einen Bahnhof, folge einer Verbindung und vergleiche die Route mit dem nächsten Direktflug.',
    },
    searchPanel: {
      headingLine1: 'Weiter reisen.',
      headingLine2: 'Besser ankommen.',
      intro: 'Vergleiche Nachtzug und Flug nach Reisezeit und CO₂.',
      back: 'Zurück',
      startLabel: 'Start',
      startPlaceholder: 'Startbahnhof wählen',
      destinationLabel: 'Ziel',
      destinationPlaceholder: 'Zielbahnhof wählen',
      stationsHeading: 'Bahnhöfe',
      noResults: 'Keine passenden Bahnhöfe gefunden',
      nearbyCount: (count, hasLocation) =>
        hasLocation
          ? `${count} Nachtzugbahnhöfe in deiner Nähe`
          : `${count} Nachtzugbahnhöfe in Europa verfügbar`,
      fromStation: (stationName) => `Ab ${stationName}`,
      directConnectionsCount: (count) =>
        count === 1 ? '1 Direktverbindung' : `${count} Direktverbindungen`,
      showRoute: (fromCity, toCity) => `Route ${fromCity} → ${toCity} anzeigen`,
      departuresFrom: (stationName) => `AB ${stationName.toUpperCase()}`,
      nightTrainBadge: 'NACHTZUG',
      directConnectionSummary: (duration) => `Direktverbindung · ${duration}`,
      co2SavingsPrefix: 'Du sparst etwa',
      co2SavingsUnit: 'kg CO₂',
      clearSelection: 'Auswahl löschen',
    },
    map: {
      hintEmpty: 'Bahnhof wählen, um Verbindungen zu sehen',
      hintSelectLine: 'Linie oder Ziel wählen, um Route hervorzuheben',
      selectedRouteLabel: 'AUSGEWÄHLTE ROUTE',
      deselectRoute: 'Route abwählen',
      compareButton: 'Nachtzug & Flug vergleichen',
      compareFlightTooltip: (fromIata, toIata) => `Flug ${fromIata} → ${toIata} vergleichen`,
      fullscreenOpen: 'Karte im Vollbild öffnen',
      fullscreenClose: 'Vollbild schließen',
      zoomIn: 'Vergrößern',
      zoomOut: 'Verkleinern',
      locateMe: 'Aktueller Standort',
      attribution: '© OpenFreeMap · © OpenStreetMap-Mitwirkende',
      locationError: 'Standort konnte nicht ermittelt werden.',
    },
    compare: {
      close: 'Vergleich schließen',
      title: 'Was passt besser zu dir?',
      nightTrain: 'NACHTZUG',
      flight: 'FLUG',
      directOvernight: 'direkt über Nacht',
      pureFlightTime: 'reine Flugzeit',
      indirectFlightNote: 'geschätzte Flugzeit (Umstieg)',
      travelTimeHeading: 'REISEZEIT',
      sleepToggleLabel: 'Schlafzeit abziehen',
      sleepToggleDesc: (hours) => `${hours} Std. Schlaf im Nachtzug`,
      waitingToggleLabel: 'Check-in und Wartezeit addieren',
      waitingToggleDesc: (hours) => `+ ${hours} Std. Transfer & Check-in`,
      co2Heading: 'CO₂ PRO PERSON',
      co2PerPkm: (grams) => `${grams} g CO₂e / Pkm`,
      co2DiffVsFlight: (kg) => `−${kg} kg CO₂ gegenüber dem Flug`,
      bookTrain: 'Zum Bahnportal',
      bookFlight: 'Zu Skyscanner',
      hoursUnit: 'Std.',
      hoursShort: 'Std.',
      minutesShort: 'Min.',
      distanceLabel: (km) => `${km} km Luftlinie`,
    },
    impact: {
      heading: 'Nachtzüge verursachen deutlich weniger CO₂ als Flüge.',
      copy: 'Pro Personenkilometer verursacht der Nachtzug in diesem Vergleich rund 96 Prozent weniger CO₂e. Ein Teil der Reise findet zudem während der üblichen Schlafzeit statt.',
      statCo2Label: 'g CO₂e pro Personenkilometer',
      nightTrainLabel: 'Nachtzug',
      flightLabel: 'Flugzeug',
      sleepStatLabel: 'mögliche Schlafzeit',
      sleepStatSub: 'Typische Ruhezeit auf einer europäischen Nachtzugstrecke',
    },
    openData: {
      heading: 'Gebaut auf Daten, die allen gehören.',
      copy: 'Unsere Berechnungen basieren auf transparenten, offenen Quellen. Jede Annahme und jeder Emissionsfaktor ist dokumentiert.',
      linkLabel: 'Zu Methodik & Daten',
      airportsLabel: 'Flughäfen und Flugrouten',
    },
    methodology: {
      title: 'Methodik und Datengrundlage',
      groupCalculation: 'Berechnung',
      groupData: 'Datengrundlage und Lizenzen',
      cardsCalculation: [
        {
          badge: '01',
          title: 'Entfernungsberechnung',
          text: 'Die Entfernung zwischen Start und Ziel wird anhand ihrer geografischen Koordinaten mit der Haversine-Formel berechnet.',
        },
        {
          badge: '02',
          title: 'Berechnung der Reisezeit',
          text: 'Für Nachtzüge werden die veröffentlichten Fahrplanzeiten verwendet. Beim Flug können Transfer, Check-in, Sicherheitskontrolle und Wartezeit zusätzlich einbezogen werden.',
        },
        {
          badge: '03',
          title: 'Berechnung der Emissionen',
          text: 'Die Personenkilometer werden mit 14 g CO₂e für den Zug und 389 g CO₂e für den Flug multipliziert.',
        },
      ],
      cardsData: [
        {
          badge: 'ODbL',
          title: 'Back-on-Track Europe',
          text: 'Die Open Night Train Database enthält Nachtzugrouten, Halte, Fahrzeiten und Koordinaten und wird zweimal täglich aktualisiert.',
        },
        {
          badge: 'ODbL',
          title: 'OpenStreetMap',
          text: 'OpenStreetMap stellt Geodaten zu Bahnhöfen, Flughäfen und zur Kartendarstellung bereit. Die Daten stammen von den OpenStreetMap-Mitwirkenden.',
        },
        {
          badge: 'CC0',
          title: 'European Airports & Air Routes',
          text: 'Der Datensatz enthält rund 260 Flughäfen mit Koordinaten und Flugverbindungen. Er ist auf Kaggle als CC0 veröffentlicht. Die Flugdauer ist ein Näherungswert.',
        },
      ],
      liveStatsPrefix: (stations, routes) =>
        `Aktuell geladener Testdatensatz: ${stations} Bahnhöfe · ${routes} Nachtzugverbindungen`,
      noteHeading: 'Über das Projekt',
      noteCopy:
        'Weitere Informationen zur Entstehung von Night or Flight und zur Zielsetzung des Projekts finden Sie auf der Projektseite.',
      noteCta: 'Mehr über das Projekt',
    },
    about: {
      title: 'Nachtzug und Flug an einem Ort vergleichen.',
      intro:
        'Das Team von „Back-on-Track Europe“ sieht Nachtzüge als effiziente und umweltfreundliche Alternative zu Flügen in Europa. Eine Anwendung, die beide Optionen vergleicht, fehlt jedoch: Angaben zu Reisezeit, Streckenlänge und CO₂-Emissionen sind auf mehrere Plattformen verteilt, und die Wettbewerbsfähigkeit von Nachtzügen ist vielen Reisenden nicht bekannt. Für Reisende in Europa entwickeln wir deshalb ein webbasiertes Vergleichsportal.',
      team: [
        {
          badge: 'DEV',
          name: 'Tobias Wiensgoll',
          role: 'Developer · Konzeption und Entwicklung von Night or Flight.',
        },
        {
          badge: 'DEV',
          name: 'Lasse Effing',
          role: 'Developer · Konzeption und Entwicklung von Night or Flight.',
        },
        {
          badge: 'DEV',
          name: 'Eren Cetinbas',
          role: 'Developer · Konzeption und Entwicklung von Night or Flight.',
        },
      ],
      noteHeading: 'Methodik und Datengrundlage',
      noteCopy:
        'Informationen zu den Berechnungsverfahren, Annahmen und verwendeten Datenquellen finden Sie auf der Methodikseite.',
      noteCta: 'Methodik & Daten',
    },
    footer: {
      tagline: 'Ein Uni-Projekt im Open Data Lab für transparentere Reiseentscheidungen.',
      productHeading: 'Produkt',
      compareLink: 'Vergleich',
      methodologyLink: 'Methodik & Daten',
      dataSourcesLink: 'Datenquellen',
      projectHeading: 'Projekt',
      githubLink: 'GitHub',
      teamLink: 'Team',
      copyright: '© 2026 Night or Flight',
      attribution: 'Daten: Back-on-Track Europe (ODbL), © OpenStreetMap-Mitwirkende',
    },
  },
  en: {
    nav: {
      compare: 'Compare',
      methodology: 'Methodology & Data',
      about: 'About the Project',
      cta: 'Compare trip',
      openMenu: 'Open menu',
      closeMenu: 'Close menu',
      toLight: 'Switch to day view',
      toDark: 'Switch to night view',
    },
    hero: {
      titleLine1: 'Night train or flight?',
      titleLine2: 'Compare your journey.',
      subline:
        'Find out how European night trains stack up against flying in travel time and CO₂ emissions.',
    },
    mapSection: {
      heading: 'Explore night trains across Europe.',
      description:
        'Pick a station, follow a direct connection, and compare the route with the nearest direct flight.',
    },
    searchPanel: {
      headingLine1: 'Travel further.',
      headingLine2: 'Arrive better.',
      intro: 'Compare night trains and flights by travel time and CO₂.',
      back: 'Back',
      startLabel: 'Origin',
      startPlaceholder: 'Choose departure station',
      destinationLabel: 'Destination',
      destinationPlaceholder: 'Choose destination station',
      stationsHeading: 'Stations',
      noResults: 'No matching stations found',
      nearbyCount: (count, hasLocation) =>
        hasLocation
          ? `${count} night train stations near you`
          : `${count} European night train stations available`,
      fromStation: (stationName) => `From ${stationName}`,
      directConnectionsCount: (count) =>
        count === 1 ? '1 direct connection' : `${count} direct connections`,
      showRoute: (fromCity, toCity) => `Show route ${fromCity} → ${toCity}`,
      departuresFrom: (stationName) => `FROM ${stationName.toUpperCase()}`,
      nightTrainBadge: 'NIGHT TRAIN',
      directConnectionSummary: (duration) => `Direct connection · ${duration}`,
      co2SavingsPrefix: 'You save around',
      co2SavingsUnit: 'kg CO₂',
      clearSelection: 'Clear selection',
    },
    map: {
      hintEmpty: 'Select a station to see connections',
      hintSelectLine: 'Select a line or destination to highlight a route',
      selectedRouteLabel: 'SELECTED ROUTE',
      deselectRoute: 'Deselect route',
      compareButton: 'Compare night train & flight',
      compareFlightTooltip: (fromIata, toIata) => `Compare flight ${fromIata} → ${toIata}`,
      fullscreenOpen: 'Open map fullscreen',
      fullscreenClose: 'Exit fullscreen',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      locateMe: 'Current location',
      attribution: '© OpenFreeMap · © OpenStreetMap contributors',
      locationError: 'Unable to determine your location.',
    },
    compare: {
      close: 'Close comparison',
      title: 'Which option fits you better?',
      nightTrain: 'NIGHT TRAIN',
      flight: 'FLIGHT',
      directOvernight: 'direct overnight',
      pureFlightTime: 'flight time only',
      indirectFlightNote: 'estimated flight time (connecting)',
      travelTimeHeading: 'TRAVEL TIME',
      sleepToggleLabel: 'Subtract sleep time',
      sleepToggleDesc: (hours) => `${hours} hrs sleep on the night train`,
      waitingToggleLabel: 'Add check-in and waiting time',
      waitingToggleDesc: (hours) => `+ ${hours} hrs transfer & check-in`,
      co2Heading: 'CO₂ PER PERSON',
      co2PerPkm: (grams) => `${grams} g CO₂e / pkm`,
      co2DiffVsFlight: (kg) => `−${kg} kg CO₂ compared to flying`,
      bookTrain: 'Book train ticket',
      bookFlight: 'Open Skyscanner',
      hoursUnit: 'hrs',
      hoursShort: 'h',
      minutesShort: 'min',
      distanceLabel: (km) => `${km} km great-circle distance`,
    },
    impact: {
      heading: 'Night trains emit drastically less CO₂ than flights.',
      copy: 'Per passenger-kilometer, the night train produces around 96 percent less CO₂e in this comparison. On top of that, most of the journey happens while you sleep.',
      statCo2Label: 'g CO₂e per passenger-kilometer',
      nightTrainLabel: 'Night train',
      flightLabel: 'Flight',
      sleepStatLabel: 'potential sleep time',
      sleepStatSub: 'Typical overnight rest on a European night train route',
    },
    openData: {
      heading: 'Built on data that belongs to everyone.',
      copy: 'Our calculations rely on transparent, open sources. Every assumption and emission factor is openly documented.',
      linkLabel: 'View methodology & data',
      airportsLabel: 'Airports and flight routes',
    },
    methodology: {
      title: 'Methodology and data sources',
      groupCalculation: 'Calculation',
      groupData: 'Data sources and licenses',
      cardsCalculation: [
        {
          badge: '01',
          title: 'Distance calculation',
          text: 'The distance between origin and destination is calculated from their geographic coordinates using the Haversine formula.',
        },
        {
          badge: '02',
          title: 'Travel time calculation',
          text: 'Night trains use published timetable durations. For flights, airport transfer, check-in, security screening, and waiting time can be added optionally.',
        },
        {
          badge: '03',
          title: 'Emissions calculation',
          text: 'Passenger-kilometers are multiplied by 14 g CO₂e for night trains and 389 g CO₂e for flights.',
        },
      ],
      cardsData: [
        {
          badge: 'ODbL',
          title: 'Back-on-Track Europe',
          text: 'The Open Night Train Database provides night train routes, stops, schedules, and coordinates, updated twice daily.',
        },
        {
          badge: 'ODbL',
          title: 'OpenStreetMap',
          text: 'OpenStreetMap provides geographic data for stations, airports, and map rendering, created by OpenStreetMap contributors.',
        },
        {
          badge: 'CC0',
          title: 'European Airports & Air Routes',
          text: 'The dataset covers roughly 260 airports with coordinates and flight connections. Published on Kaggle under CC0; flight duration is an approximation.',
        },
      ],
      liveStatsPrefix: (stations, routes) =>
        `Currently loaded sample dataset: ${stations} stations · ${routes} night train routes`,
      noteHeading: 'About the project',
      noteCopy:
        'Learn more about the background, motivation, and team behind Night or Flight on the project page.',
      noteCta: 'More about the project',
    },
    about: {
      title: 'Compare night trains and flights in one place.',
      intro:
        'The team behind “Back-on-Track Europe” views night trains as an efficient and climate-friendly alternative to flying across Europe. Yet a dedicated tool comparing both options has been missing: travel times, distances, and CO₂ emissions are scattered across platforms, and many travelers underestimate how competitive night trains are. That is why we are building an open web comparison portal for travelers in Europe.',
      team: [
        {
          badge: 'DEV',
          name: 'Tobias Wiensgoll',
          role: 'Developer · Concept and engineering of Night or Flight.',
        },
        {
          badge: 'DEV',
          name: 'Lasse Effing',
          role: 'Developer · Concept and engineering of Night or Flight.',
        },
        {
          badge: 'DEV',
          name: 'Eren Cetinbas',
          role: 'Developer · Concept and engineering of Night or Flight.',
        },
      ],
      noteHeading: 'Methodology and data sources',
      noteCopy:
        'Details on all formulas, assumptions, and open datasets used in the comparison are documented on the methodology page.',
      noteCta: 'Methodology & Data',
    },
    footer: {
      tagline: 'A university Open Data Lab project for more transparent travel decisions.',
      productHeading: 'Product',
      compareLink: 'Compare',
      methodologyLink: 'Methodology & Data',
      dataSourcesLink: 'Data sources',
      projectHeading: 'Project',
      githubLink: 'GitHub',
      teamLink: 'Team',
      copyright: '© 2026 Night or Flight',
      attribution: 'Data: Back-on-Track Europe (ODbL), © OpenStreetMap contributors',
    },
  },
}

export function formatNumber(value: number, lang: Language, maxFractionDigits = 1): string {
  return new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-US', {
    maximumFractionDigits: maxFractionDigits,
    minimumFractionDigits: maxFractionDigits === 0 ? 0 : undefined,
  }).format(value)
}

export function formatDuration(minutes: number, lang: Language): string {
  const rounded = Math.max(0, Math.round(minutes))
  const hours = Math.floor(rounded / 60)
  const mins = rounded % 60
  const t = TRANSLATIONS[lang].compare
  if (mins === 0) {
    return `${hours} ${t.hoursShort}`
  }
  return `${hours} ${t.hoursShort} ${mins} ${t.minutesShort}`
}

export function formatHoursDecimal(minutes: number, lang: Language): string {
  const hours = Math.round((minutes / 60) * 10) / 10
  return formatNumber(hours, lang, hours % 1 === 0 ? 0 : 1)
}
