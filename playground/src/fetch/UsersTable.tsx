import type { User } from "./examples";

interface Props {
  users: User[];
  /** Ids the last request added or changed. */
  changed: number[];
  disabled: boolean;
  onReset: () => void;
}

export const UsersTable = ({ users, changed, disabled, onReset }: Props) => (
  <aside>
    <h2>
      Users on the server{" "}
      <button className="quiet" disabled={disabled} onClick={onReset}>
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
            <td>{user.role ?? <span className="none">none</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
    {!users.length && <p className="none">No users left. Reset the data.</p>}
  </aside>
);
