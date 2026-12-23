import type { JSX } from "react";
import { CLASS_NAME, NONE } from "./constants";
import type { User } from "./examples";

interface Props {
  users: User[];
  // Ids the last request added or changed
  changed: number[];
  disabled: boolean;
  onReset: () => void;
}

export const UsersTable = ({
  users,
  changed,
  disabled,
  onReset
}: Props): JSX.Element => (
  <aside>
    <h2>
      Users on the server{" "}
      <button
        className={CLASS_NAME.quiet}
        disabled={disabled}
        onClick={onReset}
      >
        Reset data
      </button>
    </h2>
    <table>
      <thead>
        <tr>
          <th>id</th>
          <th>name</th>
          <th>email</th>
          <th>role</th>
        </tr>
      </thead>
      <tbody>
        {users.map(user => (
          <tr
            key={user.id}
            className={changed.includes(user.id) ? "changed" : undefined}
          >
            <td>{user.id}</td>
            <td>{user.name}</td>
            <td>{user.email}</td>
            <td>
              {user.role ?? <span className={CLASS_NAME.none}>{NONE}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    {!users.length && (
      <p className={CLASS_NAME.none}>No users left. Reset the data.</p>
    )}
  </aside>
);
