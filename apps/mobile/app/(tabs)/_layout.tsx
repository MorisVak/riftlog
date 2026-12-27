import { Tabs } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';
import { useMatch } from '@/contexts/matchContext';
import TabBar from '@/components/tabBar';
import React from 'react';

// Hoisted so the navigator is handed the SAME option objects on every render.
// This layout re-renders on every match change (it reads `phase` from context —
// a score tap, a clock pause), and rebuilding these inline made each one look
// like a fresh navigator configuration.
// No screen animation between tabs: the navigator's cross-fade flashed the
// light layer underneath through the dark screens. The bar's pill glide is
// the tab-change feedback.
const SCREEN_OPTIONS = {
  headerShown: false,
} as const;

// TabBar passes plain hex strings; the navigator's type allows any ColorValue.
const tabIcon = (name: 'home' | 'list' | 'layers' | 'user') =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Feather name={name} color={color as string} size={size} />;
  };

const renderTabBar = (props: BottomTabBarProps) => <TabBar {...props} />;
// During a match the board owns the full screen, but only on Home: on any other
// tab the bar stays, or there'd be no way back.
const renderMatchTabBar = (props: BottomTabBarProps) =>
  props.state.routes[props.state.index]?.name === 'index' ? null : <TabBar {...props} />;

// Four tabs, Home first (the app opens on it), then by how often they're
// used: History after each match, Decks before an event, Profile rarely.
// Each holds one kind of thing; settings live on Profile, in plain sight.
export default function TabsLayout() {
  const { phase } = useMatch();
  const inMatch = phase !== 'idle';

  return (
    <Tabs screenOptions={SCREEN_OPTIONS} tabBar={inMatch ? renderMatchTabBar : renderTabBar}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: tabIcon('home'),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: tabIcon('list'),
        }}
      />
      <Tabs.Screen
        name="decks"
        options={{
          title: 'Decks',
          tabBarIcon: tabIcon('layers'),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: tabIcon('user'),
        }}
      />
    </Tabs>
  );
}
