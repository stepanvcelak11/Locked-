import type { Belt, LockFormFactor, Mechanism } from '../types';

/**
 * Common practice locks with their community (LPU) belt. Belts and pinning were
 * checked against the LPU Belt Explorer, Lockwiki and locksport guides; where
 * sources disagree (versions differ), `security` says so instead of guessing.
 */
export interface CatalogLock {
  id: string;
  brand: string;
  name: string;
  belt: Belt;
  mechanism: Mechanism;
  formFactor: LockFormFactor;
  pins: number;
  keyway?: string;
  /** what is inside, in plain words */
  security: string;
  /** what this lock teaches you */
  teaches: string;
}

export const LOCK_CATALOG: CatalogLock[] = [
  {
    id: 'clear-practice',
    brand: 'Průhledný',
    name: 'cvičný zámek',
    belt: 'white',
    mechanism: 'pin-tumbler',
    formFactor: 'padlock',
    pins: 5,
    security: 'Obvykle jen standardní stavítka. Některé sady přidávají spool – podívej se dovnitř.',
    teaches: 'Uvidíš, co dělá napínák a planžeta. Pak zkus otevírat bez dívání.',
  },
  {
    id: 'master-3',
    brand: 'Master Lock',
    name: 'No. 3',
    belt: 'white',
    mechanism: 'pin-tumbler',
    formFactor: 'padlock',
    pins: 4,
    security: '4 standardní stavítka, široký otvor. Laminovaný (vrstvený) plášť.',
    teaches: 'První skutečný zámek: najít tuhé stavítko a ucítit cvaknutí.',
  },
  {
    id: 'master-5',
    brand: 'Master Lock',
    name: 'No. 5',
    belt: 'white',
    mechanism: 'pin-tumbler',
    formFactor: 'padlock',
    pins: 4,
    security: 'Větší sestra No. 3 – standardní stavítka, laminovaný plášť.',
    teaches: 'Totéž co No. 3, jen s jinými výškami stavítek. Dobrý na opakování.',
  },
  {
    id: 'brinks-brass',
    brand: 'Brinks',
    name: 'Mosazný visací zámek',
    belt: 'yellow',
    mechanism: 'pin-tumbler',
    formFactor: 'padlock',
    pins: 4,
    security: 'Standardní stavítka, někdy přesnější výroba než u levných laminovaných zámků.',
    teaches: 'Jemnější cit – stavítka cvakají méně výrazně.',
  },
  {
    id: 'master-140',
    brand: 'Master Lock',
    name: '140',
    belt: 'yellow',
    mechanism: 'pin-tumbler',
    formFactor: 'padlock',
    pins: 4,
    security: 'Podle verze: starší kusy mívají 1–3 spooly, novější bývají bez nich. Zjisti, co máš.',
    teaches: 'Často první falešné otevření (false set) a práce s napětím.',
  },
  {
    id: 'abus-55-30',
    brand: 'ABUS',
    name: '55/30',
    belt: 'yellow',
    mechanism: 'pin-tumbler',
    formFactor: 'padlock',
    pins: 4,
    security: 'Malý mosazný zámek, přesná výroba. Může mít spool.',
    teaches: 'Úzký otvor – musíš se vejít s planžetou i napínákem.',
  },
  {
    id: 'abus-55-40',
    brand: 'ABUS',
    name: '55/40',
    belt: 'orange',
    mechanism: 'pin-tumbler',
    formFactor: 'padlock',
    pins: 4,
    security: '1 standardní a 3 spooly. Evropské kusy jsou vyrobené velmi přesně.',
    teaches: 'Spooly naplno: falešné otevření, zpětný tlak a povolování napětí.',
  },
  {
    id: 'master-150',
    brand: 'Master Lock',
    name: '150',
    belt: 'orange',
    mechanism: 'pin-tumbler',
    formFactor: 'padlock',
    pins: 4,
    security: 'Zdroje se liší: některé kusy mají spooly, jiné jen standardní stavítka.',
    teaches: 'Delší třmen a větší tělo – kontrola napětí na větším zámku.',
  },
  {
    id: 'master-570',
    brand: 'Master Lock',
    name: '570 / 575',
    belt: 'orange',
    mechanism: 'pin-tumbler',
    formFactor: 'padlock',
    pins: 4,
    security: 'Bezpečnostní stavítka (spooly), přesnější výroba než laminované Master Locky.',
    teaches: 'Kombinace spoolů a tužšího napětí.',
  },
  {
    id: 'abus-64ti',
    brand: 'ABUS',
    name: '64TI Titalium (40 mm a víc)',
    belt: 'orange',
    mechanism: 'pin-tumbler',
    formFactor: 'padlock',
    pins: 5,
    security: '5 a více stavítek, obvykle se spooly. Lehké hliníkové tělo.',
    teaches: 'Víc stavítek = delší pořadí a víc trpělivosti.',
  },
  {
    id: 'abus-83-45',
    brand: 'ABUS',
    name: '83/45',
    belt: 'orange',
    mechanism: 'pin-tumbler',
    formFactor: 'padlock',
    pins: 5,
    security: 'Základní verze 4–5 stavítek s lehkými bezpečnostními prvky. Vyměnitelná vložka (často profil Schlage).',
    teaches: 'Odolný zámek s vložkou – dá se rozebrat a přestavět.',
  },
  {
    id: 'american-1100',
    brand: 'American Lock',
    name: '1100',
    belt: 'green',
    mechanism: 'pin-tumbler',
    formFactor: 'padlock',
    pins: 5,
    security: 'Spooly i serrated stavítka (např. 3 spooly + 2 serrated), někdy 6 stavítek.',
    teaches: 'Kombinace spoolů a serrated: mnoho falešných cvaknutí, přesná práce s napětím.',
  },
];

export const catalogKey = (brand: string, name: string) => `${brand} ${name}`.toLowerCase().replace(/[^a-z0-9]+/g, '');
