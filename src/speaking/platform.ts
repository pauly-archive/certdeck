// 기기와 브라우저 구분. 녹음과 음성 인식 방식의 기본값을 고를 때만 씁니다.
// ios: 아이폰과 아이패드의 모든 브라우저(모두 WebKit), samsung: 삼성 인터넷,
// android: 그 밖의 안드로이드 브라우저, desktop: 컴퓨터 브라우저.
export type Platform = 'ios' | 'samsung' | 'android' | 'desktop'

export function detectPlatform(
  userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent ?? '',
  touchPoints = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints ?? 0,
): Platform {
  // iPadOS 는 컴퓨터용 Safari 처럼 Macintosh 로 알리므로 터치 지점 수로 구분합니다.
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && touchPoints > 1)) return 'ios'
  if (/SamsungBrowser/i.test(userAgent)) return 'samsung'
  if (/Android/i.test(userAgent)) return 'android'
  return 'desktop'
}

export const PLATFORM_NAMES: Record<Platform, string> = {
  ios: '아이폰, 아이패드',
  samsung: '삼성 인터넷',
  android: '안드로이드',
  desktop: '컴퓨터',
}
