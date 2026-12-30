# Users

The users page is available to administrators and allows managing who has access to the application.

## List View

![Users list](/screenshots/users-list.png)

### Columns

| Column  | Description                                                                           |
| ------- | ------------------------------------------------------------------------------------- |
| Name    | The user's display name                                                               |
| Email   | The user's email address                                                              |
| Role    | Admin or user                                                                         |
| Actions | Shortcut buttons for common actions. Hover over the icon to see what each button does |

## Creating a User

Click **Create new User** to add a new user account.

![Create user](/screenshots/users-create.png)

### Fields

| Field    | Required | Description                               |
| -------- | -------- | ----------------------------------------- |
| Name     | Yes      | The user's display name                   |
| Email    | Yes      | The user's email address (used for login) |
| Password | Yes      | The user's password                       |
| Role     | Yes      | Admin or standard user                    |

## Viewing a User

Click the name of the user to view the user's account details.

![User detail](/screenshots/users-detail.png)

## Editing a User

Click the **Edit** button to modify the user's information.

Setting a new password signs the user out everywhere, so they need the new password to sign back in. If you set your own password here, you stay signed in on the device you are using.

::: info
Only administrators can manage users. Standard users do not have access to this page.
:::
