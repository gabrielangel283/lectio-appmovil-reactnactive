import { SectionScreen } from '@/components/section-screen';
import { mainSections } from '@/constants/main-sections';
import { Text, View } from 'react-native';

export default function ProfileScreen() {
  return (
    <SectionScreen {...mainSections.perfil}>
      <>
        <View>
          <Text>Hola</Text>
        </View>
      </>
    </SectionScreen>
  );
}
