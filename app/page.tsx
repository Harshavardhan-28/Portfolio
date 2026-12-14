import Hero from "@/components/Hero";
import AboutSection from "@/components/AboutSection";
import TechStack from "@/components/TechStack";
import ProjectCarousel from "@/components/ProjectCarousel";
import Achievements from "@/components/Achievements";
import Experience from "@/components/Experience";
import SocialGallery from "@/components/SocialGallery";
import Footer from "@/components/Footer";
import { getProjects } from "@/lib/projects";
import { getAchievements } from "@/lib/achievements";
import { getPhotos } from "@/lib/photos";

/** Projects featured in "Selected works". */
const FEATURED = 3;
/** Projects listed under "Work" in the footer. */
const FOOTER_WORK = 4;

export default async function Home() {
  // Fetched once on the server (at build time); the client sections get only
  // the fields they render.
  const [projects, achievements, photos] = await Promise.all([getProjects(), getAchievements(), getPhotos()]);
  const featured = projects
    .slice(0, FEATURED)
    .map(({ slug, title, category, image, summary, tags }) => ({ slug, title, category, image, summary, tags }));
  const hackathons = achievements.map(
    ({ slug, title, date, location, image, previewImage, previewPosition, heroPosition, facts, projectSlug }) => ({
      slug, title, date, location, image, previewImage, previewPosition, heroPosition, facts, projectSlug,
    }),
  );
  const projectRefs = projects.map(({ slug, title }) => ({ slug, title }));

  return (
    <main>
      <Hero />
      <AboutSection />
      <TechStack />
      <ProjectCarousel featured={featured} total={projects.length} />
      <Achievements achievements={hackathons} projects={projectRefs} />
      <Experience />
      <SocialGallery images={photos.map(({ src, alt }) => ({ src, alt }))} />
      <Footer isHome work={projectRefs.slice(0, FOOTER_WORK)} />
    </main>
  );
}
