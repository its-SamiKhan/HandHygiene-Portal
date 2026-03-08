# Connecting Supabase to HandHygiene ✨

Here is the exact step-by-step guide to get your cloud database running so you can start saving both Photos and Digital forms online permanently!

### Step 1: Create a Supabase Project
1. Go to **[database.new](https://database.new)** (this will redirect to Supabase).
2. Create a new organization (or use an existing one) and then create a new project.
3. Give it a name like "HandHygiene Data" and instantly generate a secure database password. (Make sure you save this password!).
4. Wait a couple of minutes for the database instance to completely boot up.

### Step 2: Grab the API Keys
1. Once inside your new project dashboard, click on the **⚙️ Settings (Gear Icon)** in the bottom left corner.
2. Under "Configuration" on the left menu, select **API**.
3. Here you will find your **`Project URL`** and your **`anon` `public` API Key**.
4. Scroll down slightly on that same page to find the **`service_role` `secret`** key. (You will need to click "Reveal" to copy it).
5. Open the `.env.local` file inside your code editor and paste those three values exactly where I left the placeholders.

### Step 3: Run the Database Migrations (Setting up the tables)
We need to create the tables to store your data and the bucket to store your photos. I have written all the SQL scripts for you.
1. In the Supabase Dashboard, click on the **SQL Editor** on the left menu (it looks like a little command prompt window `>_`).
2. Click **"+ New query"**.
3. Copy all the text from the `supabase/migrations/0000_initial_schema.sql` file in your code and paste it into the query window.
4. Hit **Run**! (This creates the `observations` and `user_roles` tables, and the Storage Bucket).
5. Next, clear the query window, copy all the text from `supabase/migrations/0001_hybrid_schema.sql`, and hit **Run** again! (This sets up the Digital Form columns and the automated compliance calculator).

### Step 4: Create Admin Users
To be able to log in, you need a user!
1. In the Supabase Dashboard, go to **Authentication** (the people icon) -> **Users** menu.
2. Click **"Add user"** -> **"Create new user"**.
3. Create a user (e.g., `admin@myhospital.com` and a password).
4. Since this is the admin, we need to mark them as one:
    - Go to the **Table Editor** (the grid icon) -> Select the `user_roles` table.
    - Click **"Insert row"**.
    - For `user_id`, select the UUID of the user you just created.
    - For `role`, type exactly: `admin`.

### Let me know when you've done this!
After you paste the keys into `.env.local` and run the SQL, let me know, and I will enable the authentication security checks (which I disabled earlier so you could preview the UI) and you'll be connected to the cloud!

---

## 🤖 Hooking up Activepieces (Agentic AI)
For your AI to fetch the `.zip` file and clear the database, you'll configure Activepieces to hit these two URLs:
1. **Export Endpoint (`GET`)**: `https://your-domain.com/api/agent-export`
2. **Clear Endpoint (`POST`)**: `https://your-domain.com/api/agent-clear`

**Security Setup**:
In Activepieces, you must add an **Authorization Header** to both HTTP requests:
- Key: `Authorization`
- Value: `Bearer secret-agent-key-123`

*(You can change this password by adding `AGENT_SECRET=your-password` to your `.env.local` file).*
