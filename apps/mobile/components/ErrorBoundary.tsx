import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { HelpMark } from './Logo';

interface State { error: Error | null; details: boolean }

/**
 * Last line of defence when a screen crashes. People see a calm, branded screen and one button;
 * the technical details are never shown in release builds (developers can open them in dev only).
 */
export class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null, details: false };
  static getDerivedStateFromError(error: Error): Partial<State> { return { error }; }
  componentDidCatch(error: Error) { console.error('App crashed', error); }
  render() {
    const { error, details } = this.state;
    if (!error) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: '#F7F4EF', alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 }}>
        <HelpMark size={64} />
        <Text style={{ fontFamily: 'Sora_700Bold', fontSize: 22, color: '#17140F', textAlign: 'center', marginTop: 8 }}>This page needs a moment</Text>
        <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 15, lineHeight: 22, color: '#6B6257', textAlign: 'center', maxWidth: 320 }}>
          Something didn't load the way it should. Your details are safe. Tap below to open it again.
        </Text>
        <Pressable accessibilityRole="button" onPress={() => this.setState({ error: null, details: false })}
          style={({ pressed }) => ({ marginTop: 10, height: 52, paddingHorizontal: 32, borderRadius: 16, backgroundColor: pressed ? '#000' : '#17140F', alignItems: 'center', justifyContent: 'center' })}>
          <Text style={{ fontFamily: 'Figtree_600SemiBold', color: '#fff', fontSize: 16 }}>Open again</Text>
        </Pressable>
        {__DEV__ ? (
          <>
            <Pressable onPress={() => this.setState({ details: !details })} hitSlop={8}>
              <Text style={{ fontFamily: 'Figtree_500Medium', color: '#9A8F80', fontSize: 12, marginTop: 6 }}>{details ? 'Hide' : 'Show'} details (developers only)</Text>
            </Pressable>
            {details ? (
              <ScrollView style={{ maxHeight: 180, alignSelf: 'stretch', backgroundColor: '#fff', borderRadius: 12, padding: 12 }}>
                <Text selectable style={{ fontSize: 11, color: '#6B6257' }}>{String(error.message)}{'\n'}{(error.stack ?? '').split('\n').slice(0, 6).join('\n')}</Text>
              </ScrollView>
            ) : null}
          </>
        ) : null}
      </View>
    );
  }
}
