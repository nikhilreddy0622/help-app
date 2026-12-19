// iOS-only app config.
// Google sign-in on iPhone needs the reversed iOS OAuth client ID as a URL scheme
// (e.g. com.googleusercontent.apps.1234-abcd). Set GOOGLE_IOS_URL_SCHEME as an EAS env var.
// Without it the build still succeeds: the Google button is hidden and Apple + email sign-in are used.
const iosUrlScheme = process.env.GOOGLE_IOS_URL_SCHEME || '';

module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...config.plugins,
    ...(iosUrlScheme ? [['@react-native-google-signin/google-signin', { iosUrlScheme }]] : []),
  ],
  extra: {
    ...config.extra,
    googleIos: !!iosUrlScheme,
    // com.googleusercontent.apps.<id>  ->  <id>.apps.googleusercontent.com
    googleIosClientId: iosUrlScheme ? `${iosUrlScheme.replace('com.googleusercontent.apps.', '')}.apps.googleusercontent.com` : '',
  },
});
