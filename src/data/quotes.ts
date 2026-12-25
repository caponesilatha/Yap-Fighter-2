import type { FighterId } from './fighters';

// All 45 pair-specific Versus quotes from Section 7 (order-independent)
const PAIR_QUOTES: Record<string, string> = {
  'alle|gere': 'The chatbot apologized to Alle. Gere wants it to take that back.',
  'alle|gabri': 'Gabri bet money against Alle’s favorite cause. And won.',
  'alle|nick': 'Nick sold Alle an ethical belt. It was not ethical.',
  'alle|andre': 'Andre has a photo of Alle at the polling station.',
  'alle|mysterious': 'Alle asked for pronouns. The mysterious one does not share data.',
  'ale|alle': 'One letter apart, two revolutions apart. And the mail keeps getting mixed up.',
  'alle|matte': 'Matte is above all labels. Alle has a label for that.',
  'alle|pietro': 'Alle gave a speech about protection. Pietro was not listening.',
  'alle|tommi': 'Alle opened the wrong wardrobe at Tommi’s place.',

  'gabri|gere': 'Gabri’s trading bot ate all of Gere’s tokens.',
  'gere|nick': 'Nick resold Gere’s login to the whole bar.',
  'andre|gere': 'Gere made the photo with AI. Andre counted six fingers.',
  'gere|mysterious': 'Gere’s AI knows who the mysterious one is. It must be stopped.',
  'ale|gere': 'Ale wants the tokens to belong to the people. Gere has just run out.',
  'gere|matte': 'Matte says the answer is within. Gere already asked Claude.',
  'gere|pietro': 'Pietro wants to regulate AI from Brussels. Gere takes it personally.',
  'gere|tommi': 'Gere’s AI checked Tommi’s antiques. It had a few questions.',

  'gabri|nick': 'Gabri put everything on belts. The belt market crashed.',
  'andre|gabri': 'Andre photographed Gabri’s portfolio. It was a horror shoot.',
  'gabri|mysterious': 'Gabri lit a cigar with a banknote. The mysterious one had just quit.',
  'ale|gabri': 'Gabri bought shares in the revolution. Ale is furious.',
  'gabri|matte': 'Matte says money is an illusion. Gabri’s account agrees.',
  'gabri|pietro': 'Gabri breaks the rules. Pietro writes them in Brussels.',
  'gabri|tommi': 'Gabri says old medals will go up. Tommi says they are not for sale.',

  'andre|nick': 'Andre’s photo of Nick came out empty. Nick wants a refund.',
  'mysterious|nick': 'Mortal enemies. One leaks every secret, the other wipes it clean.',
  'ale|nick': 'Nick sold Ale a PS5. The box was full of belts.',
  'matte|nick': 'Nick sold Matte a plane ticket to Bali. It was for a bus.',
  'nick|pietro': 'Nick offers a discount on safety. Pietro has never needed any.',
  'nick|tommi': 'Nick’s genuine 1940s belt says made in 2019.',

  'andre|mysterious': 'One flash, one face, one secret. The film must burn.',
  'ale|andre': 'Andre cropped the PS5 into the propaganda poster.',
  'andre|matte': 'Andre used the flash during meditation.',
  'andre|pietro': 'Pietro says no filter. Andre had already edited forty photos.',
  'andre|tommi': 'Andre’s drone filmed the living room parade.',

  'ale|mysterious': 'Someone at SS80 never washes the dishes. Ale has a suspect.',
  'matte|mysterious': 'Matte can see who you really are. That is a privacy problem.',
  'mysterious|pietro': 'Pietro touched everything with mozzarella hands. Bring the sanitizer.',
  'mysterious|tommi': 'Some stains on history need a stronger spray.',

  'ale|matte': 'Religion is the opium of the people. Matte asked where to buy some.',
  'ale|pietro': 'Pietro played with no pause and no save. On Ale’s PS5.',
  'ale|tommi': 'History already had this fight. Ale knows how it ended.',

  'matte|pietro': 'Same face, same DNA, same favorite topic. Nobody lets the other finish.',
  'matte|tommi': 'Matte told Tommi to let go of the past. Tommi reached for the helmet.',

  'pietro|tommi': 'Pietro wants no armor. Tommi has some to spare, and a long story about it.',
};

export function getVersusQuote(a: FighterId, b: FighterId): string {
  if (a === b) return 'There can be only one.';
  const key = a < b ? `${a}|${b}` : `${b}|${a}`;
  return PAIR_QUOTES[key] ?? 'Time to settle this once and for all.';
}
