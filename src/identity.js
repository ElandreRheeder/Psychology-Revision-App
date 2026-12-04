const aliasAdjectives = [
  'Bright', 'Cosmic', 'Curious', 'Daring', 'Dreamy', 'Electric', 'Fearless', 'Frosty',
  'Golden', 'Happy', 'Lucky', 'Lunar', 'Mighty', 'Neon', 'Nimble', 'Noble',
  'Pixel', 'Quiet', 'Rapid', 'Silver', 'Sleepy', 'Sly', 'Solar', 'Swift', 'Velvet', 'Wild'
];
const aliasNouns = [
  'Alpaca', 'Axolotl', 'Badger', 'Capybara', 'Comet', 'Dragon', 'Falcon', 'Firefly',
  'Fox', 'Gecko', 'Koala', 'Lynx', 'Manta', 'Meteor', 'Octopus', 'Otter',
  'Owl', 'Panda', 'Penguin', 'Quokka', 'Raven', 'Robot', 'Sloth', 'Tiger', 'Turtle', 'Wolf'
];
const avatarCharacters = {
  fox: ['🦊', 'Fox'], owl: ['🦉', 'Owl'], robot: ['🤖', 'Robot'], octopus: ['🐙', 'Octopus'],
  cat: ['🐱', 'Cat'], frog: ['🐸', 'Frog'], panda: ['🐼', 'Panda'], penguin: ['🐧', 'Penguin']
};
const avatarColours = {
  mint: ['#c4eddb', 'Mint'], violet: ['#e2d6ff', 'Violet'], gold: ['#ffdfa4', 'Gold'],
  sky: ['#cde4ff', 'Sky'], rose: ['#ffcfdb', 'Rose'], peach: ['#ffd9c4', 'Peach']
};
const avatarEmblems = {
  star: ['✦', 'Star'], moon: ['☾', 'Moon'], bolt: ['ϟ', 'Lightning'], spiral: ['◎', 'Orbit'], psi: ['Ψ', 'Psi']
};
const defaultAvatar = {character:'fox', colour:'mint', emblem:'star'};
function makeAlias(adjective, noun, number='') {
  return aliasAdjectives.includes(adjective) && aliasNouns.includes(noun) &&
    typeof number==='string' && /^\d{0,2}$/.test(number) ? adjective+noun+number : '';
}
function validAvatar(avatar) {
  return avatar && typeof avatar.character==='string' && typeof avatar.colour==='string' &&
    typeof avatar.emblem==='string' && Object.hasOwn(avatarCharacters,avatar.character) &&
    Object.hasOwn(avatarColours,avatar.colour) && Object.hasOwn(avatarEmblems,avatar.emblem);
}
