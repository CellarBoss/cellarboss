# Authentication

CellarBoss requires authentication to access the application. All pages except the login page are protected.

## Logging In

Navigate to your CellarBoss instance URL. If you are not already logged in, you will be redirected to the login page.

Enter your email address and password, then click **Sign In**.

Tick **Keep me signed in** to stay signed in on this browser. Leave it unticked on a shared computer.

![Login page](/screenshots/login.png)

After 5 failed attempts to log in to an account, you need to wait up to 30 seconds before trying that account again.

### First Login

For a fresh installation of CellarBoss, an administrator account will be automatically created with the username `admin@cellarboss.org` and password `adminpassword`.

::: warning
Change this password straight away, before making CellarBoss available to other people or over the internet. The default password is public, so anyone who can reach your instance could use it to log in as an administrator.

Log in, open your [Profile](/guide/profile), enter the current password and a new one, then click **Save**.
:::

## Logging Out

Click your profile icon in the top navigation bar and select **Log Out**. You will be redirected to the login page.

## Session Management

Your session is maintained via a secure cookie. How long it lasts depends on **Keep me signed in**:

- **Ticked** — you stay signed in until you go 30 days without opening CellarBoss.
- **Unticked** — you are signed out when you close the browser, or after 24 hours.

If your session expires, you will be redirected to the login page on your next action.
