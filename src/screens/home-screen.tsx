import { useAuth } from '@/auth/provider';
import { SectionScreen } from '@/components/section-screen';
import { mainSections } from '@/constants/main-sections';
import { Text } from 'react-native';

export default function HomeScreen() {

  const { user } = useAuth();

  return (
    <SectionScreen {...mainSections.inicio}>
      <>
        <Text>Hola {user?.name}</Text>

        <Text>Lorem ipsum dolor sit amet consectetur adipisicing elit. Illo nesciunt dolorem culpa nulla est similique explicabo eos eligendi facilis quibusdam et aspernatur praesentium pariatur, reiciendis iure qui eveniet natus itaque?
          Ipsa fugit accusantium temporlit vitae explicabo dicta adipisci unde pariatur tenetur. Fugit quas deleniti eveniet vitae, architecto asperiores, reiciendis dolores eius dolor repellendus maxime beatae commodi iste?
          Nobis at eaque cupiditate eione, porro minus dignissimos consectetur ab libero, tempore, impedit illo. Possimus, in vero. Adipisci iure odit ea. Harum laboriosam placeat quisquam provident et optio maiores.</Text>
      </>
    </SectionScreen>
  );
}
