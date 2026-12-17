import { StyleSheet, View } from 'react-native';
import { colors, shadows } from '../constants/theme';
import { SkeletonBlock, SkeletonProvider, SkeletonText } from './Skeleton';

const card = {
  backgroundColor: colors.surface,
  borderRadius: 24,
  borderWidth: 1,
  borderColor: 'rgba(11,77,59,0.06)',
  ...shadows.sm,
};

const sectionTitleRow = {
  flexDirection: 'row' as const,
  justifyContent: 'space-between' as const,
  paddingHorizontal: 24,
  marginBottom: 12,
};

export function HomeSkeleton() {
  return (
    <SkeletonProvider>
      <View style={styles.screen}>
        <View style={styles.greenHeader}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
            <View style={{ gap: 8 }}>
              <SkeletonBlock tone="onGreen" width={86} height={12} />
              <SkeletonBlock tone="onGreen" width={166} height={24} />
              <SkeletonBlock tone="onGreen" width={214} height={11} />
            </View>
            <SkeletonBlock tone="onGreen" width={44} height={44} radius={22} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.headerStat}>
                <SkeletonBlock tone="onGreen" width={48} height={20} />
                <SkeletonBlock tone="onGreen" width={62} height={9} />
              </View>
            ))}
          </View>
        </View>

        <View style={{ paddingTop: 16, paddingBottom: 126 }}>
          <View style={sectionTitleRow}>
            <SkeletonBlock width={116} height={10} />
            <SkeletonBlock width={74} height={10} />
          </View>
          <View style={[card, { marginHorizontal: 16, marginBottom: 16, padding: 20 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <View style={{ gap: 7 }}>
                <SkeletonBlock width={132} height={14} />
                <SkeletonBlock width={68} height={10} />
              </View>
              <SkeletonBlock width={58} height={22} radius={11} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 100 }}>
              {[46, 68, 38, 82, 54, 92].map((h, i) => (
                <SkeletonBlock
                  key={i}
                  height={h}
                  radius={6}
                  style={{ flex: 1, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}
                />
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <SkeletonBlock key={i} width={34} height={8} />
              ))}
            </View>
          </View>

          <View style={sectionTitleRow}>
            <SkeletonBlock width={96} height={10} />
            <SkeletonBlock width={52} height={10} />
          </View>
          <View style={[card, { marginHorizontal: 16, marginBottom: 16, padding: 20 }]}>
            <SkeletonBlock width={88} height={10} style={{ marginBottom: 12 }} />
            <SkeletonBlock width="76%" height={16} style={{ marginBottom: 10 }} />
            <SkeletonText lines={3} height={11} gap={7} />
            <View style={{ marginTop: 14, backgroundColor: colors.bg2, borderRadius: 12, padding: 12, gap: 7 }}>
              <SkeletonBlock width="94%" height={9} />
              <SkeletonBlock width="66%" height={9} />
            </View>
            <SkeletonBlock width={112} height={10} style={{ marginTop: 14 }} />
          </View>

          <View style={sectionTitleRow}>
            <SkeletonBlock width={82} height={10} />
          </View>
          <View style={[card, { marginHorizontal: 16, padding: 20, gap: 16 }]}>
            {[0, 1].map((i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <SkeletonBlock width={40} height={40} radius={12} />
                <View style={{ flex: 1, gap: 7 }}>
                  <SkeletonBlock width="62%" height={13} />
                  <SkeletonBlock width="44%" height={10} />
                </View>
                <SkeletonBlock width={58} height={20} radius={10} />
              </View>
            ))}
          </View>
        </View>
      </View>
    </SkeletonProvider>
  );
}

export function LogSkeleton() {
  return (
    <SkeletonProvider>
      <View style={styles.screen}>
        <View style={styles.greenHeader}>
          <View style={{ gap: 8, marginBottom: 20 }}>
            <SkeletonBlock tone="onGreen" width={124} height={22} />
            <SkeletonBlock tone="onGreen" width={190} height={11} />
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <View key={i} style={styles.slotPill}>
                <SkeletonBlock tone="onGreen" width={26} height={14} />
                <SkeletonBlock tone="onGreen" width={30} height={7} />
              </View>
            ))}
          </View>
        </View>

        <View style={{ paddingTop: 20, paddingBottom: 126 }}>
          <View style={[card, { marginHorizontal: 16, marginBottom: 16, padding: 20 }]}>
            <SkeletonBlock width={118} height={15} style={{ marginBottom: 18 }} />
            <SkeletonBlock width={92} height={9} style={{ marginBottom: 10 }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
              {[86, 112, 78, 82, 86, 72].map((w, i) => (
                <SkeletonBlock key={i} width={w} height={34} radius={17} />
              ))}
            </View>
            <SkeletonBlock width={88} height={9} style={{ marginBottom: 12 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 20 }}>
              <View style={{ flex: 1, backgroundColor: colors.greenXlight, borderRadius: 20, padding: 20, alignItems: 'center', gap: 10 }}>
                <SkeletonBlock width={96} height={44} radius={12} />
                <SkeletonBlock width={80} height={10} />
              </View>
              <View style={{ gap: 10 }}>
                <SkeletonBlock width={48} height={48} radius={12} />
                <SkeletonBlock width={48} height={48} radius={12} />
              </View>
            </View>
            <SkeletonBlock width="100%" height={50} radius={9999} />
          </View>

          <View style={sectionTitleRow}>
            <SkeletonBlock width={112} height={10} />
          </View>
          <View style={[card, { marginHorizontal: 16, marginBottom: 16, padding: 20 }]}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[100, 88, 122, 96, 108, 74, 88].map((w, i) => (
                <SkeletonBlock key={i} width={w} height={38} radius={19} />
              ))}
            </View>
          </View>

          <View style={sectionTitleRow}>
            <SkeletonBlock width={132} height={10} />
          </View>
          <View style={[card, { marginHorizontal: 16, padding: 20, gap: 16 }]}>
            {[0, 1].map((i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <SkeletonBlock width={40} height={40} radius={12} />
                <View style={{ flex: 1, gap: 7 }}>
                  <SkeletonBlock width="58%" height={13} />
                  <SkeletonBlock width="72%" height={10} />
                </View>
                <SkeletonBlock width={62} height={22} radius={11} />
              </View>
            ))}
          </View>
        </View>
      </View>
    </SkeletonProvider>
  );
}

export function TipsSkeleton() {
  return (
    <SkeletonProvider>
      <View style={{ paddingHorizontal: 16, paddingBottom: 126 }}>
        {[0, 1].map((i) => (
          <View
            key={i}
            style={{
              borderRadius: 24,
              padding: 20,
              marginBottom: 16,
              backgroundColor: i === 0 ? '#D8E7E1' : colors.surface,
              borderWidth: i === 0 ? 0 : 1,
              borderColor: 'rgba(11,77,59,0.06)',
              ...shadows.sm,
            }}
          >
            <SkeletonBlock width={76} height={9} style={{ marginBottom: 12 }} />
            <SkeletonBlock width="68%" height={17} style={{ marginBottom: 12 }} />
            <SkeletonText lines={3} height={11} gap={7} />
            <View style={{ marginTop: 14, backgroundColor: colors.bg2, borderRadius: 12, padding: 12, gap: 7 }}>
              <SkeletonBlock width="94%" height={9} />
              <SkeletonBlock width="70%" height={9} />
            </View>
          </View>
        ))}

        <SkeletonBlock width={126} height={14} style={{ marginTop: 6, marginBottom: 12 }} />
        {[0, 1, 2].map((i) => (
          <View key={i} style={[card, { borderRadius: 20, padding: 16, marginBottom: 10 }]}>
            <SkeletonBlock width={58} height={8} style={{ marginBottom: 8 }} />
            <SkeletonBlock width="66%" height={13} style={{ marginBottom: 8 }} />
            <SkeletonText lines={2} height={10} gap={6} />
          </View>
        ))}
      </View>
    </SkeletonProvider>
  );
}

export function HistorySkeleton() {
  return (
    <SkeletonProvider>
      <View style={{ paddingBottom: 126 }}>
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 16 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[card, { flex: 1, alignItems: 'center', paddingVertical: 16, gap: 7 }]}>
              <SkeletonBlock width={38} height={22} />
              <SkeletonBlock width={54} height={9} />
              <SkeletonBlock width={28} height={7} />
            </View>
          ))}
        </View>

        <SkeletonBlock width={152} height={16} style={{ marginHorizontal: 16, marginBottom: 12 }} />
        <View style={[card, { marginHorizontal: 16, marginBottom: 16, padding: 16 }]}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <View key={i} style={{ width: '30%', minWidth: 90, alignItems: 'center', paddingVertical: 12, backgroundColor: colors.bg2, borderRadius: 12, gap: 6 }}>
                <SkeletonBlock width={42} height={18} />
                <SkeletonBlock width={52} height={8} />
                <SkeletonBlock width={32} height={6} />
              </View>
            ))}
          </View>
        </View>

        <SkeletonBlock width={98} height={16} style={{ marginHorizontal: 16, marginBottom: 12 }} />
        <View style={[card, { marginHorizontal: 16, marginBottom: 16, padding: 16, gap: 16 }]}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1, gap: 7 }}>
                <SkeletonBlock width="46%" height={13} />
                <SkeletonBlock width="28%" height={9} />
              </View>
              <SkeletonBlock width={30} height={18} />
            </View>
          ))}
        </View>
      </View>
    </SkeletonProvider>
  );
}

export function ProfileSkeleton() {
  return (
    <SkeletonProvider>
      <View style={styles.screen}>
        <View style={{ paddingBottom: 126 }}>
          <View style={{ backgroundColor: colors.green, paddingTop: 52, paddingBottom: 28, paddingHorizontal: 24, alignItems: 'center' }}>
            <SkeletonBlock tone="onGreen" width={80} height={80} radius={40} style={{ marginBottom: 14 }} />
            <SkeletonBlock tone="onGreen" width={168} height={22} style={{ marginBottom: 9 }} />
            <SkeletonBlock tone="onGreen" width={142} height={11} style={{ marginBottom: 14 }} />
            <SkeletonBlock tone="onGreen" width={106} height={28} radius={14} />
          </View>

          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: -18, marginBottom: 18 }}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[card, { flex: 1, padding: 14, alignItems: 'center', gap: 8 }]}>
                <SkeletonBlock width={44} height={9} />
                <SkeletonBlock width={42} height={19} />
              </View>
            ))}
          </View>

          {[0, 1, 2].map((section) => (
            <View key={section} style={{ marginBottom: 8 }}>
              <SkeletonBlock width={104} height={11} style={{ marginHorizontal: 24, marginBottom: 10, marginTop: 10 }} />
              <View style={[card, { marginHorizontal: 16, paddingHorizontal: 16, paddingVertical: 6 }]}>
                {[0, 1].map((row) => (
                  <View
                    key={row}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      paddingVertical: 14,
                      borderBottomWidth: row === 0 ? 1 : 0,
                      borderBottomColor: colors.bg2,
                    }}
                  >
                    <SkeletonBlock width={38} height={38} radius={12} />
                    <View style={{ flex: 1, gap: 7 }}>
                      <SkeletonBlock width="52%" height={13} />
                      <SkeletonBlock width="72%" height={10} />
                    </View>
                    <SkeletonBlock width={14} height={14} radius={7} />
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      </View>
    </SkeletonProvider>
  );
}

export function MedicationsSkeleton() {
  return (
    <SkeletonProvider>
      <View style={styles.screen}>
        <View style={styles.greenHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 16 }}>
            <SkeletonBlock tone="onGreen" width={24} height={24} radius={8} />
            <View style={{ gap: 7 }}>
              <SkeletonBlock tone="onGreen" width={126} height={20} />
              <SkeletonBlock tone="onGreen" width={96} height={10} />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[0, 1].map((i) => (
              <View key={i} style={[styles.headerStat, { padding: 12, borderRadius: 16 }]}>
                <SkeletonBlock tone="onGreen" width={46} height={20} />
                <SkeletonBlock tone="onGreen" width={72} height={9} />
              </View>
            ))}
          </View>
        </View>

        <View style={{ paddingTop: 16, paddingBottom: 96, gap: 12 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[card, { marginHorizontal: 16, padding: 16 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <SkeletonBlock width={44} height={44} radius={14} />
                <View style={{ flex: 1, gap: 7 }}>
                  <SkeletonBlock width="58%" height={14} />
                  <SkeletonBlock width="70%" height={10} />
                </View>
                <SkeletonBlock width={64} height={30} radius={15} />
              </View>
            </View>
          ))}
        </View>
      </View>
    </SkeletonProvider>
  );
}

export function AppointmentsSkeleton() {
  return (
    <SkeletonProvider>
      <View style={styles.screen}>
        <View style={styles.greenHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 16 }}>
            <SkeletonBlock tone="onGreen" width={24} height={24} radius={8} />
            <View style={{ gap: 7 }}>
              <SkeletonBlock tone="onGreen" width={136} height={20} />
              <SkeletonBlock tone="onGreen" width={120} height={10} />
            </View>
          </View>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <SkeletonBlock tone="onGreen" width={40} height={40} radius={12} />
            <View style={{ flex: 1, gap: 7 }}>
              <SkeletonBlock tone="onGreen" width="54%" height={12} />
              <SkeletonBlock tone="onGreen" width="72%" height={9} />
            </View>
            <SkeletonBlock tone="onGreen" width={52} height={22} radius={11} />
          </View>
        </View>

        <View style={{ paddingTop: 16, paddingBottom: 96 }}>
          <SkeletonBlock width={112} height={10} style={{ marginHorizontal: 24, marginBottom: 12 }} />
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={[card, { borderRadius: 20, marginHorizontal: 16, marginBottom: 10, padding: 14 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <SkeletonBlock width={40} height={40} radius={12} />
                <View style={{ flex: 1, gap: 7 }}>
                  <SkeletonBlock width="56%" height={13} />
                  <SkeletonBlock width="74%" height={9} />
                  <SkeletonBlock width="46%" height={9} />
                </View>
                <SkeletonBlock width={52} height={22} radius={11} />
              </View>
            </View>
          ))}
        </View>
      </View>
    </SkeletonProvider>
  );
}

export function AlertDetailSkeleton() {
  return (
    <SkeletonProvider>
      <View style={styles.screen}>
        <View style={[styles.greenHeader, { paddingBottom: 20 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 10 }}>
            <SkeletonBlock tone="onGreen" width={24} height={24} radius={8} />
            <SkeletonBlock tone="onGreen" width={126} height={20} />
          </View>
          <SkeletonBlock tone="onGreen" width={70} height={10} style={{ marginLeft: 8 }} />
        </View>

        <View style={{ padding: 16, gap: 12 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[card, { padding: 16 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <SkeletonBlock width={40} height={40} radius={12} />
                <View style={{ flex: 1, gap: 9 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <SkeletonBlock width="58%" height={13} />
                    <SkeletonBlock width={48} height={18} radius={9} />
                  </View>
                  <SkeletonText lines={3} height={10} gap={7} />
                </View>
              </View>
            </View>
          ))}
        </View>
      </View>
    </SkeletonProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  greenHeader: {
    backgroundColor: colors.green,
    paddingTop: 52,
    paddingHorizontal: 24,
    paddingBottom: 20,
    flexShrink: 0,
  },
  headerStat: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 7,
  },
  slotPill: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 6,
  },
});
