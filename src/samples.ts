import { gradeAnswer, type CuratedAnswer, type CuratedPrompt, type ScoringPoints } from './matching'

function answer(tier: ScoringPoints, canonical: string, ...aliases: string[]): CuratedAnswer {
  return { tier, canonical, aliases }
}

function prompt(text: string, ...answers: CuratedAnswer[]): CuratedPrompt {
  return { text, answers }
}

const sky = [
  prompt('Name one of the eight planets in our solar system.',
    answer(10, 'Earth'), answer(15, 'Mars'), answer(15, 'Jupiter'), answer(30, 'Saturn'),
    answer(60, 'Venus'), answer(60, 'Mercury'), answer(85, 'Uranus'), answer(100, 'Neptune')),
  prompt('Name one of the eight main phases of the Moon.',
    answer(10, 'Full moon', 'full'), answer(15, 'New moon', 'new'), answer(30, 'First quarter', '1st quarter'),
    answer(30, 'Last quarter', 'third quarter', '3rd quarter'), answer(60, 'Waxing crescent'),
    answer(60, 'Waxing gibbous'), answer(85, 'Waning gibbous'), answer(100, 'Waning crescent')),
  prompt('Name one of the first eight elements on the periodic table.',
    answer(10, 'Hydrogen', 'H'), answer(15, 'Helium', 'He'), answer(15, 'Oxygen', 'O'), answer(30, 'Carbon', 'C'),
    answer(60, 'Nitrogen', 'N'), answer(60, 'Lithium', 'Li'), answer(85, 'Boron', 'B'), answer(100, 'Beryllium', 'Be')),
  prompt('Name one of the seven SI base units.',
    answer(10, 'Metre', 'meter', 'm'), answer(15, 'Second', 's'), answer(30, 'Kilogram', 'kg'),
    answer(60, 'Kelvin', 'K'), answer(60, 'Ampere', 'amp', 'A'), answer(85, 'Mole', 'mol'), answer(100, 'Candela', 'cd')),
  prompt('Name one of the seven traditional rainbow colors.',
    answer(10, 'Red'), answer(15, 'Blue'), answer(30, 'Green'), answer(30, 'Yellow'),
    answer(60, 'Orange'), answer(85, 'Violet'), answer(100, 'Indigo')),
  prompt('Name one of the twelve signs of the Western zodiac.',
    answer(10, 'Leo'), answer(15, 'Aries'), answer(15, 'Gemini'), answer(30, 'Cancer'), answer(30, 'Virgo'),
    answer(30, 'Scorpio'), answer(60, 'Pisces'), answer(60, 'Libra'), answer(60, 'Taurus'),
    answer(85, 'Sagittarius'), answer(85, 'Aquarius'), answer(100, 'Capricorn')),
  prompt('Name a day of the week in English.',
    answer(10, 'Monday', 'Mon'), answer(15, 'Sunday', 'Sun'), answer(30, 'Friday', 'Fri'),
    answer(30, 'Saturday', 'Sat'), answer(60, 'Wednesday', 'Wed'), answer(85, 'Tuesday', 'Tue', 'Tues'),
    answer(100, 'Thursday', 'Thu', 'Thurs')),
]

const earth = [
  prompt('Name a continent in the seven-continent model.',
    answer(10, 'Asia'), answer(15, 'Europe'), answer(30, 'Africa'), answer(30, 'North America'),
    answer(60, 'South America'), answer(85, 'Australia', 'Oceania'), answer(100, 'Antarctica')),
  prompt('Name one of the five oceans on Earth.',
    answer(10, 'Pacific', 'Pacific Ocean'), answer(15, 'Atlantic', 'Atlantic Ocean'),
    answer(30, 'Indian', 'Indian Ocean'), answer(85, 'Arctic', 'Arctic Ocean'),
    answer(100, 'Southern', 'Southern Ocean', 'Antarctic', 'Antarctic Ocean')),
  prompt('Name a type of chess piece.',
    answer(10, 'King'), answer(15, 'Queen'), answer(30, 'Pawn'), answer(60, 'Knight'),
    answer(85, 'Rook', 'Castle'), answer(100, 'Bishop')),
  prompt('Name one of the five traditional human senses.',
    answer(10, 'Sight', 'vision', 'seeing'), answer(15, 'Hearing', 'sound'), answer(30, 'Smell', 'olfaction'),
    answer(60, 'Touch', 'feeling'), answer(100, 'Taste', 'gustation')),
  prompt('Name a color on the five Olympic rings.',
    answer(10, 'Blue'), answer(15, 'Red'), answer(30, 'Yellow'), answer(60, 'Green'), answer(100, 'Black')),
  prompt('Name a number on a standard six-sided die.',
    answer(10, 'Six', '6'), answer(15, 'One', '1'), answer(30, 'Three', '3'),
    answer(60, 'Two', '2'), answer(85, 'Five', '5'), answer(100, 'Four', '4')),
  prompt('Name a month with exactly 30 days.',
    answer(10, 'April', 'Apr'), answer(30, 'June', 'Jun'), answer(60, 'September', 'Sep', 'Sept'),
    answer(100, 'November', 'Nov')),
]

export const sampleRounds = [
  { number: 1, prompts: sky, counts: { 120: 1, 210: 2, 300: 3, 375: 2, 470: 1, 540: 1 } },
  { number: 2, prompts: earth, counts: { 95: 1, 190: 1, 260: 3, 340: 2, 435: 1, 560: 1 } },
] as const

export function sampleRound(number: number) {
  const round = sampleRounds.find(item => item.number === number)
  if (!round) throw new RangeError(`Unknown sample round: ${number}`)
  return round
}

export function tryAnswer(question: CuratedPrompt, value: string, timedOut: boolean) {
  const result = gradeAnswer(question, value)
  return result.points || timedOut ? result : null
}
