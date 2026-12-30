import { MagicalSky } from "@/components/Magic";
export default function Privacy() {
  return (
    <main className="scene">
      <MagicalSky />
      <article className="panel stack">
        <h1>Privacy</h1>
        <p>
          Anyone with a jar link can read its title, creator name and greeting.
          Names and four digits are easy to guess. For sensitive memories, omit
          the phone number and send a private invitation directly. Anyone
          holding that link can read the memory and save photos.
        </p>
        <p>
          Memora stores your jar, messages, encrypted mobile numbers, viewing
          times and access records in MongoDB. Cloudinary stores authenticated
          photographs. We use essential session cookies and remember your music
          preference on this device. A separate recovery cookie lets you use
          your short code in this browser for up to a year, even after logout.
          We count requests with keyed network identifiers to limit abuse.
        </p>
        <p>
          Anonymous wishes omit the sender and recipient identity. Your writing
          or photos may still identify you. The creator can read wishes after
          the stated midnight and export them as images. Shared downloads and
          copies outside Memora are outside our control.
        </p>
        <p>
          Creators can remove a person and their photos in the editor or delete
          the entire jar under access settings. For removal, contact the person
          who invited you. Unpublished uploads expire after 24 hours and are
          collected by the daily cleanup. Published jars stay until deleted.
          Keep your code and backup file private.
        </p>
      </article>
    </main>
  );
}
