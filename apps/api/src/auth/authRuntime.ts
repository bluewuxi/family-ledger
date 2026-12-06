import { AuthStateRepository } from "../repositories/authStateRepository";
import { runtimeAuthTableName } from "@family-ledger/shared";
let repository: AuthStateRepository | undefined;
export function getAuthStateRepository(): AuthStateRepository {
 const tableName = runtimeAuthTableName(process.env);
 return repository ??= new AuthStateRepository(tableName);
}
