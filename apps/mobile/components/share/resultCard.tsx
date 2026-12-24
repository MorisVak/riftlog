import React from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { splitCardName, type CardRef } from '@riftlog/core';
import { LegendPortrait, type FacePlace } from '@/components/deck/cardArt';
import { VersusArt } from '@/components/match/versusBanner';
import ScoreGraph from '@/components/match/scoreGraph';
import Icon from '@/components/icon';
import Wordmark from '@/components/wordmark';
import type { DetailGameVM } from '@/lib/matchDetailView';
import type { Result } from '@/lib/historyView';

/**
 * The picture of a match you can share, 4:5. Three looks of the same facts:
 *
 * - `faceoff` — both legends at the slanted cut, as at the match's start;
 * - `spotlight` — your legend alone, the result in large letters;
 * - `race` — the score race of every game (needs recorded points).
 *
 * Your own match only (Riot policy: no stats across users). The opponent's
 * name is left off unless asked for: it's their name, not yours to post.
 */
export type ShareStyle = 'faceoff' | 'spotlight' | 'race';

export type ShareMatch = {
  result: Result;
  title: string;
  score: string;
  you: { name: string; legend: CardRef | null };
  them: { name: string; legend: CardRef | null };
  /** e.g. "Best of 3" */
  format: string;
  date: string;
  deck: string | null;
  games: DetailGameVM[];
};

export const CARD_RATIO = 5 / 4;

const RESULT_TEXT: Record<Result, string> = {
  win: 'text-win-text',
  loss: 'text-loss-text',
  draw: 'text-draw-text',
};
const LETTER_BOX: Record<Result, string> = {
  win: 'bg-win-tint',
  loss: 'bg-loss-tint',
  draw: 'bg-draw-tint',
};

// `background` mirrored for gradient stops.
const SHADE = ['#0D1B2A99', '#0D1B2A00', '#0D1B2A00', '#0D1B2AE6', '#0D1B2AFA'] as const;
const SHADE_STOPS = [0, 0.2, 0.42, 0.72, 1] as const;
const FILL = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

const YOUR_FACE: FacePlace = { x: 0.38, y: 0.36, size: 0.27 };
const THEIR_FACE: FacePlace = { x: 0.63, y: 0.36, size: 0.27 };
const SOLO_FACE: FacePlace = { x: 0.5, y: 0.32, size: 0.32, pictureOnly: true };

/** The stand-ins for a blank name mean nothing to whoever gets the picture. */
const named = (name: string): string | null =>
  name === 'You' || name === 'Opponent' ? null : name;

const champion = (legend: CardRef | null): string | null =>
  legend ? splitCardName(legend.name).head : null;

const Header = ({ match }: { match: ShareMatch }) => (
  <View className="flex-row items-center justify-between px-5 pt-4">
    <Wordmark height={22} />
    <Text className="font-display text-[12px] text-ink-primary/85">
      {match.format} · {match.date}
    </Text>
  </View>
);

const Footer = ({ match }: { match: ShareMatch }) => (
  <View className="mt-3 flex-row items-center justify-between gap-4 border-t border-ink-primary/15 pt-2.5">
    <Text className="flex-1 font-display text-[12px] text-ink-primary/85" numberOfLines={1}>
      {match.deck ?? ''}
    </Text>
    <Text className="font-display text-[12px] text-accent-soft">riftlog.net</Text>
  </View>
);

/** A Bo3's games in small: letter and score. Nothing for a Bo1. */
const GameChips = ({ games }: { games: DetailGameVM[] }) =>
  games.length < 2 ? null : (
    <View className="flex-row gap-1.5">
      {games.map((g) => (
        <View
          key={g.id}
          className={`flex-row items-center gap-1.5 rounded-md px-2 py-0.5 ${
            g.result === 'unfinished' ? 'bg-elevated' : LETTER_BOX[g.result]
          }`}
        >
          {g.letter && g.result !== 'unfinished' && (
            <Text className={`font-display-bold text-[11px] ${RESULT_TEXT[g.result]}`}>
              {g.letter}
            </Text>
          )}
          <Text className="font-mono text-[11px] text-ink-primary">
            {g.you}–{g.them}
          </Text>
        </View>
      ))}
    </View>
  );

const Side = ({
  legend,
  name,
  align,
}: {
  legend: CardRef | null;
  name: string | null;
  align: 'left' | 'right';
}) => (
  <View className={`flex-1 ${align === 'right' ? 'items-end' : ''}`}>
    <Text
      className="font-display-bold text-[21px] text-ink-primary"
      numberOfLines={1}
      adjustsFontSizeToFit
    >
      {champion(legend) ?? name ?? (align === 'left' ? 'Me' : 'Opponent')}
    </Text>
    {legend && name && (
      <Text className="text-[13px] text-ink-primary/75" numberOfLines={1}>
        {name}
      </Text>
    )}
  </View>
);

/** Names as they go on the picture: null = left off. */
type LookProps = { match: ShareMatch; you: string | null; them: string | null };

const FaceOff = ({ match, you, them }: LookProps) => (
  <>
    <VersusArt
      you={match.you.legend}
      them={match.them.legend}
      outcome={match.result}
      yourFace={YOUR_FACE}
      theirFace={THEIR_FACE}
      tall
    />
    <LinearGradient colors={SHADE} locations={SHADE_STOPS} style={FILL} />
    <Header match={match} />
    <View className="absolute bottom-0 left-0 right-0 px-5 pb-4">
      <View className="items-center">
        <Text className={`font-display-bold text-[24px] ${RESULT_TEXT[match.result]}`}>
          {match.title}
        </Text>
        <Text className="font-mono text-[76px] leading-[82px] text-ink-primary">
          {match.score}
        </Text>
        <GameChips games={match.games} />
      </View>
      <View className="mt-2 flex-row items-start gap-4">
        <Side legend={match.you.legend} name={you} align="left" />
        <Side legend={match.them.legend} name={them} align="right" />
      </View>
      <Footer match={match} />
    </View>
  </>
);

const Spotlight = ({ match, you, them }: LookProps) => {
  const theirs = champion(match.them.legend);
  return (
    <>
      {match.you.legend ? (
        <LegendPortrait card={match.you.legend} place={SOLO_FACE} />
      ) : (
        <View className="absolute inset-0 items-center bg-elevated pt-24">
          <Icon name="user" size={96} className="text-border" />
        </View>
      )}
      <LinearGradient colors={SHADE} locations={SHADE_STOPS} style={FILL} />
      <Header match={match} />
      <View className="absolute bottom-0 left-0 right-0 px-5 pb-4">
        <Text
          className={`font-display-bold text-[54px] leading-[60px] tracking-tight ${RESULT_TEXT[match.result]}`}
        >
          {match.title}
        </Text>
        <Text className="text-[15px] text-ink-primary" numberOfLines={1}>
          {[you, champion(match.you.legend)].filter(Boolean).join(' · ')}
        </Text>
        <View className="mt-3 flex-row items-center gap-3">
          <Text className="font-mono text-[34px] leading-[40px] text-ink-primary">
            {match.score}
          </Text>
          <Text className="font-display text-[13px] text-ink-primary/75">vs</Text>
          {match.them.legend && (
            <View className="h-11 w-11 overflow-hidden rounded-full border border-ink-primary/30 bg-surface">
              <LegendPortrait card={match.them.legend} />
            </View>
          )}
          <View className="flex-1">
            <Text className="font-display-bold text-[15px] text-ink-primary" numberOfLines={1}>
              {theirs ?? them ?? 'Opponent'}
            </Text>
            {theirs && them && (
              <Text className="text-[12px] text-ink-primary/75" numberOfLines={1}>
                {them}
              </Text>
            )}
          </View>
        </View>
        {match.games.length > 1 && (
          <View className="mt-2.5">
            <GameChips games={match.games} />
          </View>
        )}
        <Footer match={match} />
      </View>
    </>
  );
};

/** Each race's height, so one, two or three games fill the same space. */
const RACE_H: Record<number, number> = { 1: 170, 2: 78, 3: 44 };

const FaceTile = ({ legend }: { legend: CardRef | null }) => (
  <View className="h-[86px] w-[86px] items-center justify-center overflow-hidden rounded-2xl bg-elevated">
    {legend ? (
      <LegendPortrait card={legend} />
    ) : (
      <Icon name="user" size={32} className="text-border" />
    )}
  </View>
);

const Race = ({ match, you, them }: LookProps) => {
  const games = match.games.slice(0, 3);
  return (
    <View className="flex-1 bg-background">
      <Header match={match} />
      <View className="flex-row items-center gap-3 px-5 pt-4">
        <FaceTile legend={match.you.legend} />
        <View className="flex-1 items-center">
          <Text className={`font-display-bold text-[17px] ${RESULT_TEXT[match.result]}`}>
            {match.title}
          </Text>
          <Text className="font-mono text-[44px] leading-[50px] text-ink-primary">
            {match.score}
          </Text>
        </View>
        <FaceTile legend={match.them.legend} />
      </View>
      <View className="flex-row gap-4 px-5 pt-2">
        <Side legend={match.you.legend} name={you} align="left" />
        <Side legend={match.them.legend} name={them} align="right" />
      </View>
      <View className="flex-1 justify-center gap-3 px-5">
        {games.map((g) => (
          <View key={g.id} className="flex-row items-center gap-3">
            {games.length > 1 && (
              <Text className="w-6 font-display text-[12px] text-ink-secondary">G{g.n}</Text>
            )}
            <View className="flex-1">
              {g.graph ? (
                <ScoreGraph graph={g.graph} bare height={RACE_H[games.length] ?? 44} />
              ) : (
                <Text className="font-mono text-[16px] text-ink-primary">
                  {g.you}–{g.them}
                </Text>
              )}
            </View>
          </View>
        ))}
      </View>
      <View className="px-5 pb-4">
        <Footer match={match} />
      </View>
    </View>
  );
};

const ResultCard = ({
  match,
  look,
  width,
  showOpponent,
}: {
  match: ShareMatch;
  look: ShareStyle;
  width: number;
  showOpponent: boolean;
}) => {
  const them = showOpponent ? named(match.them.name) : null;
  const you = named(match.you.name);
  return (
    <View
      style={{ width, height: Math.round(width * CARD_RATIO) }}
      className="overflow-hidden bg-background"
    >
      {look === 'faceoff' ? (
        <FaceOff match={match} you={you} them={them} />
      ) : look === 'spotlight' ? (
        <Spotlight match={match} you={you} them={them} />
      ) : (
        <Race match={match} you={you} them={them} />
      )}
    </View>
  );
};

export default ResultCard;
