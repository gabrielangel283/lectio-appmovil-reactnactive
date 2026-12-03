import { SectionScreen } from '@/components/section-screen';
import { mainSections } from '@/constants/main-sections';
import { useTheme } from '@/hooks/use-theme';
import { Text, View } from 'react-native';

export default function ProfileScreen() {
  const colors = useTheme();

  return (
    <SectionScreen {...mainSections.perfil}>
      <>
        <View>
          <Text style={{ color: colors.text }}>Hola</Text>
        </View>
      </>
    </SectionScreen>
  );
}
