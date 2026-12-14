import { colours } from './theme'

/** The header look every stack in the app shares. */
export const stackScreenOptions = {
  headerStyle: { backgroundColor: colours.background },
  headerTintColor: colours.foreground,
  headerTitleStyle: { fontFamily: 'Newsreader_500Medium', fontSize: 22 },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colours.background },
} as const
