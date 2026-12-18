// SAMPLE DATA – every record is flagged `sample: true`, shown with a SAMPLE tag in the UI,
// and can be edited, deleted, or removed in bulk from the Reset dialog.

import { makeAvatar, makeLogo, teamColor } from '../lib/avatar.js';

const TEAM_SEED = [
  ['Riverside FC', 'RFC'],
  ['Harbour United', 'HBU'],
  ['Hilltop Rangers', 'HTR'],
  ['Palm City FC', 'PCF'],
  ['Lagoon Vikings', 'LVA'],
  ['Spice Route Warriors', 'SRW'],
];

export const sampleTeams = () =>
  TEAM_SEED.map(([name, short], i) => ({
    id: `team-${i + 1}`,
    name,
    short,
    logo: makeLogo(short, teamColor(i)),
    color: teamColor(i),
    budget: 30000,
    maxSquad: 3,
    sample: true,
  }));

const PLAYER_SEED = [
  ['Arjun Nair', 'FWD', 5000],
  ['Anand Krishnan', 'FWD', 4500],
  ['Shamil K', 'FWD', 3500],
  ['Fahad Rahman', 'MID', 4000],
  ['Ravi Menon', 'MID', 3000],
  ['Sanjay Thomas', 'MID', 2500],
  ['Nikhil Joseph', 'DEF', 3500],
  ['Irfan Ali', 'DEF', 3000],
  ['Ajmal P', 'DEF', 2500],
  ['Basil Varghese', 'DEF', 2000],
  ['Vishnu Prasad', 'GK', 2000],
  ['Jibin Raj', 'GK', 1500],
];

export const samplePlayers = () =>
  PLAYER_SEED.map(([name, position, basePrice], i) => ({
    id: `player-${i + 1}`,
    name,
    position,
    basePrice,
    photo: makeAvatar(name, position),
    status: 'Available',
    soldTo: null,
    soldPrice: null,
    sample: true,
  }));
