import { StyleProp, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '../constants/theme';
import {
  ALERT_LANGUAGES,
  type AlertLanguageCode,
  type AlertLanguageSection,
} from '../constants/alertLanguages';

interface AlertLanguageSwitcherProps {
  sections: AlertLanguageSection[];
  activeCode: AlertLanguageCode;
  onSelect: (code: AlertLanguageCode) => void;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export default function AlertLanguageSwitcher({
  sections,
  activeCode,
  onSelect,
  compact = false,
  style,
}: AlertLanguageSwitcherProps) {
  const { t } = useTranslation();
  const available = ALERT_LANGUAGES.filter((language) =>
    sections.some((section) => section.code === language.code),
  );
  if (available.length < 2) return null;

  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, style]}>
      {available.map((language) => {
        const active = language.code === activeCode;
        return (
          <TouchableOpacity
            key={language.code}
            onPress={() => onSelect(language.code)}
            activeOpacity={0.75}
            style={{
              paddingVertical: compact ? 3 : 5,
              paddingHorizontal: compact ? 8 : 10,
              borderRadius: 50,
              backgroundColor: active ? colors.green : colors.greenLight,
            }}
          >
            <Text
              style={{
                fontSize: compact ? 9 : 10,
                fontWeight: '700',
                color: active ? colors.white : colors.green,
              }}
            >
              {t(language.labelKey)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
