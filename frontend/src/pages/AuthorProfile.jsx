import Empty from '../components/Empty'
import Page from '../components/Page'

// Javni podaci o autoru, najveći ulov i njegove lokacije. ID autora je u adresi (useParams).
export default function AuthorProfile() {
  return (
    <Page title="Profil autora">
      <Empty text="Stranica je u izradi." />
    </Page>
  )
}
