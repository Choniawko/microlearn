import type { Concept, Domain, LearningPath } from '@/domain/schemas';

export const domains: Domain[] = [
  { id: 'math', name: 'Matematyka', palette: 'plum' },
  { id: 'circuits', name: 'Obwody i pola', palette: 'teal' },
  { id: 'machines', name: 'Maszyny', palette: 'brick' },
  { id: 'grid', name: 'Sieci', palette: 'blue' },
  { id: 'install', name: 'Instalacje i bezpieczeństwo', palette: 'ochre' },
  { id: 'control', name: 'Automatyka i energoelektronika', palette: 'rose' },
  { id: 'storage', name: 'OZE i magazyny', palette: 'moss' },
];

const c = (id: string, name: string, domain: string, level: number, prereqs: string, summary: string): Concept => ({
  id, name, domain, level, summary, prereqs: prereqs ? prereqs.split(' ') : [],
});

export const concepts: Concept[] = [
  c('trig', 'Sinus i kąt', 'math', 1, '', 'Sinus jako rzut obracającego się promienia.'),
  c('vectors', 'Wektory', 'math', 1, '', 'Wielkości mające kierunek: siła, pole, wskaz.'),
  c('derivative', 'Pochodna', 'math', 2, '', 'Szybkość zmian w danej chwili.'),
  c('integral', 'Całka', 'math', 2, 'derivative', 'Sumowanie nieskończenie małych przyczynków.'),
  c('exponential', 'Funkcja wykładnicza', 'math', 2, 'derivative', 'Zmiana proporcjonalna do bieżącej wartości.'),
  c('diffeq', 'Równania różniczkowe', 'math', 3, 'derivative exponential', 'Opis układu przez szybkość jego zmian.'),
  c('complex', 'Liczby zespolone', 'math', 2, 'trig vectors', 'Długość i kąt zapisane jedną liczbą.'),
  c('fourier', 'Szereg Fouriera', 'math', 4, 'trig integral', 'Rozkład przebiegu okresowego na sinusy.'),
  c('laplace', 'Transformata Laplace’a', 'math', 4, 'diffeq complex', 'Zamiana równań różniczkowych na algebraiczne.'),

  c('voltage', 'Napięcie', 'circuits', 1, '', 'Energia przypadająca na jednostkę ładunku.'),
  c('current', 'Prąd', 'circuits', 1, '', 'Ładunek przepływający w jednostce czasu.'),
  c('ohm', 'Prawo Ohma', 'circuits', 1, 'voltage current', 'Związek napięcia, prądu i rezystancji.'),
  c('kirchhoff', 'Prawa Kirchhoffa', 'circuits', 1, 'ohm', 'Zachowanie ładunku i energii w obwodzie.'),
  c('power', 'Moc i energia', 'circuits', 1, 'ohm', 'Tempo zamiany energii i jej suma w czasie.'),
  c('thevenin', 'Twierdzenie Thévenina', 'circuits', 3, 'kirchhoff', 'Obwód widziany z dwóch zacisków.'),
  c('capacitance', 'Pojemność', 'circuits', 2, 'voltage derivative', 'Magazynowanie energii w polu elektrycznym.'),
  c('rc', 'Obwód RC', 'circuits', 2, 'capacitance ohm exponential', 'Ładowanie ze stałą czasową RC.'),
  c('magnetic-field', 'Pole magnetyczne', 'circuits', 2, 'current vectors', 'Pole wokół płynącego prądu.'),
  c('induction', 'Indukcja elektromagnetyczna', 'circuits', 2, 'magnetic-field derivative', 'Zmienny strumień wytwarza napięcie.'),
  c('inductance', 'Indukcyjność i samoindukcja', 'circuits', 2, 'induction', 'Cewka przeciwstawia się zmianom prądu.'),
  c('rl', 'Obwód RL', 'circuits', 2, 'inductance ohm exponential', 'Narastanie prądu ze stałą czasową L/R.'),
  c('ac', 'Prąd przemienny', 'circuits', 2, 'trig voltage', 'Sinusoida: amplituda, częstotliwość, faza.'),
  c('rms', 'Wartość skuteczna', 'circuits', 2, 'ac power integral', 'Prąd stały o takim samym skutku cieplnym.'),
  c('phasor', 'Wskazy', 'circuits', 3, 'complex ac', 'Sinusoida jako nieruchomy wektor.'),
  c('reactance', 'Reaktancja', 'circuits', 3, 'inductance capacitance ac', 'Opór cewki i kondensatora zależny od częstotliwości.'),
  c('impedance', 'Impedancja', 'circuits', 3, 'reactance phasor', 'Rezystancja i reaktancja razem.'),
  c('ac-power', 'Moc czynna i bierna', 'circuits', 3, 'impedance rms', 'P, Q, S i współczynnik mocy.'),
  c('pf-correction', 'Kompensacja mocy biernej', 'circuits', 3, 'ac-power', 'Lokalne źródło mocy biernej odciąża sieć.'),
  c('resonance', 'Rezonans', 'circuits', 3, 'impedance', 'Reaktancje się znoszą, energia krąży między L i C.'),
  c('three-phase', 'Układ trójfazowy', 'circuits', 3, 'phasor', 'Trzy sinusoidy przesunięte o 120°.'),
  c('harmonics', 'Harmoniczne', 'circuits', 4, 'fourier three-phase', 'Składowe o wielokrotnościach 50 Hz.'),

  c('em-force', 'Siła elektrodynamiczna', 'machines', 2, 'magnetic-field', 'Pole działa siłą na przewód z prądem.'),
  c('transformer', 'Transformator', 'machines', 3, 'induction ac', 'Dwa uzwojenia sprzężone wspólnym strumieniem.'),
  c('transformer-losses', 'Straty transformatora', 'machines', 3, 'transformer power', 'Straty w żelazie i w miedzi.'),
  c('dc-motor', 'Silnik prądu stałego', 'machines', 2, 'em-force induction', 'Komutator utrzymuje kierunek momentu.'),
  c('rotating-field', 'Wirujące pole magnetyczne', 'machines', 3, 'three-phase magnetic-field', 'Trzy nieruchome cewki, jedno wirujące pole.'),
  c('induction-motor', 'Silnik indukcyjny', 'machines', 3, 'rotating-field induction em-force', 'Prąd wirnika powstaje przez indukcję.'),
  c('slip', 'Poślizg', 'machines', 3, 'induction-motor', 'Różnica prędkości pola i wirnika.'),
  c('motor-start', 'Rozruch silnika', 'machines', 3, 'slip', 'Duży prąd przy umiarkowanym momencie.'),
  c('sync-machine', 'Maszyna synchroniczna', 'machines', 4, 'rotating-field', 'Wirnik wiruje dokładnie z polem.'),

  c('transmission', 'Przesył energii', 'grid', 3, 'three-phase ac-power', 'Wysokie napięcie ogranicza straty.'),
  c('voltage-drop', 'Spadek napięcia', 'grid', 2, 'ohm power', 'Napięcie tracone na impedancji przewodu.'),
  c('per-unit', 'Jednostki względne', 'grid', 4, 'impedance transformer', 'Wielkości odniesione do wspólnej bazy.'),
  c('short-circuit', 'Zwarcia', 'grid', 4, 'impedance transformer', 'Prąd ograniczony tylko impedancją źródła.'),
  c('protection', 'Automatyka zabezpieczeniowa', 'grid', 4, 'short-circuit', 'Szybkie i wybiórcze wyłączanie zakłóceń.'),
  c('symmetrical', 'Składowe symetryczne', 'grid', 5, 'three-phase short-circuit', 'Asymetria jako suma trzech układów symetrycznych.'),
  c('neutral-point', 'Punkt neutralny sieci SN', 'grid', 4, 'three-phase short-circuit', 'Sposób uziemienia decyduje o prądzie doziemnym.'),
  c('frequency', 'Częstotliwość i bilans mocy', 'grid', 3, 'power ac', 'Częstotliwość jako wskaźnik równowagi systemu.'),
  c('smart-grid', 'Inteligentna sieć', 'grid', 3, 'transmission scada', 'Sieć mierzona i sterowana na bieżąco.'),

  c('shock', 'Rażenie prądem', 'install', 1, 'ohm', 'Skutek zależy od prądu, drogi i czasu.'),
  c('safe-work', 'Bezpieczna praca', 'install', 1, 'shock', 'Pięć zasad pracy w stanie beznapięciowym.'),
  c('earthing', 'Układy sieci TN, TT, IT', 'install', 2, 'shock', 'Jak uziemiono źródło i odbiorniki.'),
  c('mcb', 'Wyłącznik nadprądowy', 'install', 2, 'power', 'Ochrona przewodu przed przeciążeniem i zwarciem.'),
  c('auto-off', 'Samoczynne wyłączenie zasilania', 'install', 2, 'earthing mcb', 'Uszkodzenie wywołuje prąd, który wyłącza obwód.'),
  c('rcd', 'Wyłącznik różnicowoprądowy', 'install', 2, 'kirchhoff shock', 'Porównuje prąd wpływający i powracający.'),
  c('cable-sizing', 'Dobór przewodów', 'install', 2, 'mcb voltage-drop', 'Obciążalność, zabezpieczenie i spadek napięcia.'),
  c('measurements', 'Pomiary instalacji', 'install', 3, 'auto-off rcd', 'Dowód, że ochrona naprawdę zadziała.'),

  c('contactor', 'Stycznik', 'control', 2, 'magnetic-field', 'Mały prąd cewki przełącza duży prąd obwodu.'),
  c('plc', 'Sterownik PLC', 'control', 2, 'contactor', 'Cykl: odczyt wejść, program, zapis wyjść.'),
  c('feedback', 'Sprzężenie zwrotne', 'control', 2, '', 'Sterowanie na podstawie zmierzonego skutku.'),
  c('pid', 'Regulator PID', 'control', 3, 'feedback derivative integral', 'Reakcja na uchyb, jego historię i trend.'),
  c('scada', 'SCADA i telemechanika', 'control', 3, 'plc', 'Zdalny nadzór i sterowanie procesem.'),
  c('rectifier', 'Prostownik', 'control', 2, 'ac', 'Zamiana prądu przemiennego na stały.'),
  c('pwm', 'Modulacja PWM', 'control', 3, 'inductance rms', 'Regulacja przez szybkie włączanie i wyłączanie.'),
  c('inverter', 'Falownik', 'control', 3, 'pwm rectifier', 'Prąd przemienny o zadanej częstotliwości.'),

  c('pv', 'Fotowoltaika', 'storage', 2, 'power', 'Zamiana światła na prąd stały.'),
  c('battery', 'Ogniwa i akumulatory', 'storage', 2, 'voltage power', 'Pojemność, moc, stan naładowania.'),
  c('bess', 'BESS', 'storage', 3, 'battery inverter', 'Bateryjny magazyn energii przyłączony do sieci.'),
  c('hems', 'HEMS', 'storage', 3, 'pv battery', 'Zarządzanie energią w domu.'),
  c('grid-services', 'Usługi systemowe', 'storage', 4, 'bess frequency', 'Regulacja częstotliwości i napięcia.'),
];

const list = (s: string) => s.trim().split(/\s+/);
const NOTE = 'Dobór tematów jest założeniem autora aplikacji. Porównaj go z aktualnymi zasadami rekrutacji uczelni.';
const CORE = `derivative integral diffeq complex kirchhoff thevenin rc rl phasor impedance ac-power resonance three-phase transformer`;

export const paths: LearningPath[] = [
  {
    id: 'pp-see', name: 'Sieci i automatyka elektroenergetyczna', subtitle: 'Elektrotechnika, II stopień, Politechnika Poznańska', note: NOTE,
    concepts: list(`${CORE} fourier laplace harmonics rotating-field induction-motor sync-machine transmission per-unit short-circuit symmetrical neutral-point protection frequency feedback pid scada`),
  },
  {
    id: 'pp-isd', name: 'Inteligentne sieci dystrybucyjne', subtitle: 'Elektroenergetyka, II stopień, Politechnika Poznańska', note: NOTE,
    concepts: list(`${CORE} harmonics pf-correction transmission voltage-drop per-unit short-circuit neutral-point frequency smart-grid scada plc pwm inverter pv battery bess hems grid-services`),
  },
  {
    id: 'ele02', name: 'ELE.02', subtitle: 'Montaż, uruchamianie i konserwacja instalacji, maszyn i urządzeń elektrycznych',
    note: 'Dobór tematów jest założeniem autora aplikacji. Zakres egzaminu określa informator CKE.',
    concepts: list('voltage current ohm kirchhoff power ac rms three-phase shock safe-work earthing mcb rcd auto-off cable-sizing voltage-drop measurements contactor plc transformer dc-motor induction-motor motor-start rectifier'),
  },
  {
    id: 'ele05', name: 'ELE.05', subtitle: 'Eksploatacja maszyn, urządzeń i instalacji elektrycznych',
    note: 'Dobór tematów jest założeniem autora aplikacji. Zakres egzaminu określa informator CKE.',
    concepts: list('power ac-power pf-correction three-phase shock safe-work earthing auto-off rcd measurements transformer transformer-losses induction-motor slip motor-start sync-machine short-circuit protection contactor'),
  },
];
