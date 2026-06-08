import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

const dbPath = path.resolve('blog.db');
let dbConnection = null;

// Connect to SQLite and initialize schema/seed if needed
export async function getDb() {
  if (dbConnection) return dbConnection;

  // Open database connection
  dbConnection = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  // Enable foreign keys
  await dbConnection.get('PRAGMA foreign_keys = ON');

  // Initialize tables if they don't exist
  const schema = fs.readFileSync(path.resolve('schema.sql'), 'utf-8');
  await dbConnection.exec(schema);

  // Seed data if database is empty
  const userCount = await dbConnection.get('SELECT COUNT(*) as count FROM users');
  if (userCount.count === 0) {
    await seedDatabase(dbConnection);
  }

  return dbConnection;
}

async function seedDatabase(db) {
  console.log('Seeding initial database content...');

  // Create hashed passwords
  const passwordSalt = 10;
  const hashMarcus = bcrypt.hashSync('marcusPass123', passwordSalt);
  const hashSarah = bcrypt.hashSync('sarahDev99', passwordSalt);
  const hashElena = bcrypt.hashSync('elenaCreative', passwordSalt);

  // 1. Insert Users
  const users = [
    { username: 'marcus_codes', email: 'marcus@designbytes.io', hash: hashMarcus },
    { username: 'sarah_dev', email: 'sarah@webcraft.com', hash: hashSarah },
    { username: 'elena_ux', email: 'elena@visualspace.design', hash: hashElena }
  ];

  const userIds = {};
  for (const user of users) {
    const result = await db.run(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [user.username, user.email, user.hash]
    );
    userIds[user.username] = result.lastID;
  }

  // 2. Insert Posts
  const posts = [
    {
      user_id: userIds['marcus_codes'],
      title: 'The art of writing clean CSS without framework fatigue',
      excerpt: 'How keeping things simple and relying on modern native CSS features can make stylesheets clean, maintainable, and fun to write again.',
      content: `I remember when writing stylesheets felt like building a custom house. You laid every brick, designed every corner, and knew exactly where each line of code went. Somewhere along the line, the industry shifted. We started packaging everything into complex framework utilities, utility-first patterns, and preprocessor workflows that require five build steps just to compile a border radius.

Don't get me wrong, frameworks have their place. When you're managing a massive enterprise system with dozens of teams, constraints are helpful. But for small-to-medium projects, we've traded our understanding of the browser for dependency lists.

Modern CSS has quietly grown up. We now have CSS variables (custom properties) that solve our dynamic theme issues natively. We have native Nesting, CSS Grid, and Flexbox which handle almost every layout challenge without third-party overrides. Container Queries allow elements to respond to their parent components instead of just the browser viewport.

By taking a step back and writing vanilla CSS with a structured design system, we get:
1. Zero compilation steps for basic styling.
2. Lightweight page loads (no 100kb framework stylesheets).
3. Code that is completely standard and won't go out of style when the next framework release comes around.

Next time you spin up a project, try starting with a blank style.css file. Structure it with clean custom properties for color, typography, and spacing, and see how clean and straightforward web development can actually feel.`
    },
    {
      user_id: userIds['sarah_dev'],
      title: 'Why I stopped using full-blown state managers for simple web apps',
      excerpt: 'A pragmatic look at how over-engineering state management kills productivity, and how native browser solutions are often more than enough.',
      content: `If you browse web development forums today, you'll be convinced that you cannot build a simple dashboard without installing Redux, Zustand, or a state machine. It has become a reflex. We create a new project, add our state manager, define actions, selectors, and reducers before we've even coded our first button.

Last year, I had to build a simple client-facing metrics tool. Out of habit, I set up a global state store. A week into development, I noticed I was spending more time writing boilerplate actions and debugging context providers than actually building features. 

I decided to run an experiment: I deleted the state manager completely.

Instead, I used native state sharing patterns. In SPA environments, passing simple callback props, using standard query parameters in the URL to store UI state, and leveraging the web-standard Context API for authentication was more than enough. 

Why did this work so well?
- **URL as state**: By putting filters, active tabs, and search queries in the URL search params, users could refresh the page or share links and see exactly the same view. A global store doesn't do this out of the box.
- **Locality of behavior**: Most UI states (like whether a modal is open, or a list is loading) belong solely to the component rendering them. Moving them to a global store adds cognitive load without any functional benefit.
- **Fewer dependencies**: That means faster install times, easier security audits, and less API surface area to break when dependencies update.

Let's stop building simple projects with architecture meant for Facebook. Start simple, keep state local, and only scale up to heavy state libraries when you feel the genuine pain of prop-drilling.`
    },
    {
      user_id: userIds['elena_ux'],
      title: 'Designing interfaces that breathe: The importance of negative space',
      excerpt: 'Negative space is not empty space—it is a functional design element that guides user attention and builds a premium feel.',
      content: `One of the most common mistakes in client design feedback is the urge to fill every pixel. 'There is too much blank space here, can we make the text larger or add an image?' is a comment almost every designer has heard.

But negative space (or whitespace) is not wasted screen real estate. It is the active force that holds a design together. It gives elements breathing room and helps the human brain digest information.

Think of it like music. The silence between the notes is what makes the melody work. If every instrument played constantly at full volume, it wouldn't be a song; it would be noise. Web interfaces are the same. When you crowd text, buttons, and graphics together, they all compete for attention, resulting in cognitive overload.

Here is how whitespace serves a functional purpose in user interfaces:
- **Visual Hierarchy**: Larger gaps around elements naturally signal import. A title with generous margin stands out far more than one crammed against a paragraph.
- **Improved Readability**: Increasing the line-height and paragraph spacing makes reading long-form articles a pleasure rather than a chore.
- **Aesthetic Premium**: High-end brands like Apple, Stripe, and architectural firms use massive margins. It projects confidence and elegance. Cheap, spammy websites, on the other hand, pack ads and links into every corner.

When styling your next application, try increasing your padding and margin steps. Give your cards more space, separate sections with generous gaps, and let the page breathe. You will be surprised by how much more polished the entire experience feels.`
    }
  ];

  const postIds = {};
  for (const post of posts) {
    const result = await db.run(
      'INSERT INTO posts (user_id, title, excerpt, content) VALUES (?, ?, ?, ?)',
      [post.user_id, post.title, post.excerpt, post.content]
    );
    postIds[post.title] = result.lastID;
  }

  // 3. Insert Comments
  const comments = [
    {
      post_id: postIds['The art of writing clean CSS without framework fatigue'],
      user_id: userIds['sarah_dev'],
      content: 'Spot on, Marcus! I started writing raw CSS with custom properties for my personal site last month and it was incredibly refreshing. Native nesting is a absolute game changer.'
    },
    {
      post_id: postIds['The art of writing clean CSS without framework fatigue'],
      user_id: userIds['elena_ux'],
      content: 'Yes! And from a design handoff perspective, standard CSS variables map beautifully to design tokens in Figma. It makes translation between design and code seamless.'
    },
    {
      post_id: postIds['Why I stopped using full-blown state managers for simple web apps'],
      user_id: userIds['marcus_codes'],
      content: 'Using URL search params for state is such an underrated pattern. It solves so many user experience quirks for free (like bookmarking filters). Thanks for writing this, Sarah.'
    },
    {
      post_id: postIds['Designing interfaces that breathe: The importance of negative space'],
      user_id: userIds['marcus_codes'],
      content: 'The comparison to music is perfect. "The silence between notes is what makes the melody." Definitely saving this article to share with my clients next time they ask to cram more widgets on the homepage!'
    }
  ];

  for (const comment of comments) {
    await db.run(
      'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)',
      [comment.post_id, comment.user_id, comment.content]
    );
  }

  console.log('Database seeding completed successfully.');
}
