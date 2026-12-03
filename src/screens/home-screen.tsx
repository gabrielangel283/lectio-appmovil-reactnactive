import { SectionScreen } from '@/components/section-screen';
import { mainSections } from '@/constants/main-sections';

export default function HomeScreen() {
  return <SectionScreen {...mainSections.inicio} />;
}
