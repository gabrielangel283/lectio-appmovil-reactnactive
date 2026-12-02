import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const BOOK_WIDTH = 208;
const BOOK_HEIGHT = 140;

type ReadingBookProps = {
  animate?: boolean;
  onOpened?: () => void;
  width?: number;
};

export function ReadingBook({ animate = false, onOpened, width = BOOK_WIDTH }: ReadingBookProps) {
  const reduceMotion = useReducedMotion();
  const shouldAnimate = animate && !reduceMotion;
  // Web uses the same initial state for server rendering and hydration.
  const opening = useSharedValue(animate && (Platform.OS === 'web' || shouldAnimate) ? 0 : 1);
  const scale = width / BOOK_WIDTH;

  useEffect(() => {
    if (!shouldAnimate) {
      opening.set(1);
      onOpened?.();
      return;
    }

    opening.set(
      withTiming(1, { duration: 850, easing: Easing.out(Easing.cubic) }, (finished) => {
        'worklet';
        if (finished && onOpened) {
          scheduleOnRN(onOpened);
        }
      }),
    );
    return () => cancelAnimation(opening);
  }, [onOpened, opening, shouldAnimate]);

  const leftOpening = useAnimatedStyle(() => ({
    transform: [{ scaleX: interpolate(opening.get(), [0, 1], [0.12, 1]) }],
  }));
  const rightOpening = useAnimatedStyle(() => ({
    transform: [{ scaleX: interpolate(opening.get(), [0, 1], [0.25, 1]) }],
  }));

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ width, height: BOOK_HEIGHT * scale }}>
      <View style={[styles.book, { left: (width - BOOK_WIDTH) / 2, transform: [{ scale }] }]}>
        <View style={styles.shadow} />
        <Animated.View
          nativeID={animate ? 'lectiio-book-left' : undefined}
          style={[styles.half, styles.leftHalf, leftOpening]}>
          <View style={[styles.cover, styles.leftSlant]}>
            <View style={styles.pageEdges} />
            <View style={styles.leftPage}>
              <View style={styles.pageHeading} />
              <View style={styles.pageLine} />
              <View style={styles.pageLine} />
              <View style={[styles.pageLine, styles.shortLine]} />
            </View>
          </View>
        </Animated.View>
        <Animated.View
          nativeID={animate ? 'lectiio-book-right' : undefined}
          style={[styles.half, styles.rightHalf, rightOpening]}>
          <View style={[styles.cover, styles.rightSlant]}>
            <View style={styles.pageEdges} />
            <View style={styles.rightPage}>
              <View style={styles.pageLine} />
              <View style={styles.pageLine} />
              <View style={[styles.pageLine, styles.shortLine]} />
            </View>
            <View style={styles.bookmark} />
          </View>
        </Animated.View>
        <View style={styles.binding} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  book: {
    position: 'absolute',
    top: 0,
    width: BOOK_WIDTH,
    height: BOOK_HEIGHT,
    transformOrigin: 'center top',
  },
  shadow: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 5,
    height: 16,
    borderRadius: 100,
    backgroundColor: 'rgba(2, 25, 52, 0.27)',
  },
  half: {
    position: 'absolute',
    top: 13,
    width: BOOK_WIDTH / 2,
    height: 105,
  },
  leftHalf: {
    left: 0,
    transformOrigin: 'right center',
  },
  rightHalf: {
    right: 0,
    transformOrigin: 'left center',
  },
  cover: {
    flex: 1,
    backgroundColor: '#52A9D3',
  },
  leftSlant: {
    borderTopLeftRadius: 13,
    borderBottomLeftRadius: 13,
    transform: [{ skewY: '10deg' }],
  },
  rightSlant: {
    borderTopRightRadius: 13,
    borderBottomRightRadius: 13,
    transform: [{ skewY: '-10deg' }],
  },
  pageEdges: {
    position: 'absolute',
    top: 4,
    left: 5,
    right: 5,
    bottom: 6,
    borderRadius: 10,
    backgroundColor: '#ADCDE1',
  },
  leftPage: {
    position: 'absolute',
    top: 0,
    left: 6,
    right: 0,
    bottom: 12,
    paddingTop: 19,
    paddingHorizontal: 15,
    borderTopLeftRadius: 11,
    borderBottomLeftRadius: 10,
    backgroundColor: '#FBF7EF',
    gap: 7,
  },
  rightPage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 6,
    bottom: 12,
    paddingTop: 24,
    paddingHorizontal: 14,
    borderTopRightRadius: 11,
    borderBottomRightRadius: 10,
    backgroundColor: '#E1EFF8',
    gap: 8,
  },
  pageHeading: {
    width: '43%',
    height: 5,
    borderRadius: 4,
    marginBottom: 3,
    backgroundColor: '#7EAAC4',
  },
  pageLine: {
    width: '100%',
    height: 3,
    borderRadius: 3,
    backgroundColor: '#B9CEDB',
  },
  shortLine: {
    width: '67%',
  },
  bookmark: {
    position: 'absolute',
    bottom: -6,
    right: 22,
    width: 11,
    height: 23,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: '#F2BF71',
  },
  binding: {
    position: 'absolute',
    left: BOOK_WIDTH / 2 - 2,
    top: 22,
    width: 4,
    height: 105,
    backgroundColor: '#91B9D2',
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
});
