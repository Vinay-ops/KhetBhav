const usersService = require('../src/services/usersService');
const repositories = require('../src/repositories');

describe('usersService.provisionUser (atomic provisioning)', () => {
  beforeEach(() => {
    repositories.getRepositories().reset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('provisions user, default farm, and default preferences atomically', async () => {
    const repos = repositories.getRepositories();
    const txSpy = jest.spyOn(repos, 'withTransaction');

    const user = await usersService.provisionUser({
      firebaseUid: 'fb-new-1',
      email: 'farmer1@example.com',
      name: 'Ramesh Patil',
    });

    expect(txSpy).toHaveBeenCalledTimes(1);
    expect(user.firebaseUid).toBe('fb-new-1');

    const farm = await repos.farms.findOne({ userId: user.id });
    const prefs = await repos.preferences.findById(user.id);
    expect(farm).toBeTruthy();
    expect(farm.name).toBe('My Farm');
    expect(prefs).toBeTruthy();
    expect(prefs.language).toBe('en');
  });

  test('rolls back user creation if default farm creation fails', async () => {
    const repos = repositories.getRepositories();
    jest.spyOn(repos.farms, 'insert').mockRejectedValueOnce(new Error('farm insert failed'));

    await expect(
      usersService.provisionUser({
        firebaseUid: 'fb-fail-farm',
        email: 'farmfail@example.com',
        name: 'Farm Fail',
      })
    ).rejects.toThrow('farm insert failed');
  });

  test('rolls back user and farm creation if preferences creation fails', async () => {
    const repos = repositories.getRepositories();
    jest.spyOn(repos.preferences, 'insert').mockRejectedValueOnce(new Error('prefs insert failed'));

    await expect(
      usersService.provisionUser({
        firebaseUid: 'fb-fail-prefs',
        email: 'prefsfail@example.com',
        name: 'Prefs Fail',
      })
    ).rejects.toThrow('prefs insert failed');
  });

  test('handles concurrent duplicate firebase_uid unique violation (23505) safely', async () => {
    const repos = repositories.getRepositories();
    const existing = await repos.users.insert({
      id: 'existing-user-id',
      firebaseUid: 'fb-race-1',
      email: 'race@example.com',
      name: 'Race User',
      shortName: 'Race',
      mobile: '',
      state: '',
      district: '',
      village: '',
      avatarUrl: '',
      disabled: false,
    });

    // Simulate findOne returning null before the transaction, then 23505 inside the transaction,
    // followed by findOne returning the concurrently-created user.
    jest.spyOn(repos.users, 'findOne')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existing);

    const uniqueErr = Object.assign(new Error('duplicate key value violates unique constraint "users_firebase_uid_key"'), {
      code: '23505',
      constraint: 'users_firebase_uid_key',
    });
    jest.spyOn(repos, 'withTransaction').mockRejectedValueOnce(uniqueErr);

    const result = await usersService.provisionUser({
      firebaseUid: 'fb-race-1',
      email: 'race@example.com',
      name: 'Race User',
    });

    expect(result.id).toBe('existing-user-id');
  });

  test('re-throws unrelated 23505 unique violations', async () => {
    const repos = repositories.getRepositories();
    const otherUniqueErr = Object.assign(new Error('duplicate key value violates unique constraint "users_email_key"'), {
      code: '23505',
      constraint: 'users_email_key',
    });
    jest.spyOn(repos, 'withTransaction').mockRejectedValueOnce(otherUniqueErr);

    await expect(
      usersService.provisionUser({
        firebaseUid: 'fb-err-unique',
        email: 'dup@example.com',
        name: 'Dup User',
      })
    ).rejects.toThrow('users_email_key');
  });

  test('re-throws unrelated database errors during provisioning', async () => {
    const repos = repositories.getRepositories();
    const otherErr = Object.assign(new Error('connection terminated'), { code: '08006' });
    jest.spyOn(repos, 'withTransaction').mockRejectedValueOnce(otherErr);

    await expect(
      usersService.provisionUser({
        firebaseUid: 'fb-err-1',
        email: 'err@example.com',
        name: 'Err User',
      })
    ).rejects.toThrow('connection terminated');
  });

  test('existing-user login updates email if changed without re-running provisioning transaction', async () => {
    const repos = repositories.getRepositories();
    const created = await usersService.provisionUser({
      firebaseUid: 'fb-existing-1',
      email: 'old@example.com',
      name: 'Existing User',
    });

    const txSpy = jest.spyOn(repos, 'withTransaction');
    const updated = await usersService.provisionUser({
      firebaseUid: 'fb-existing-1',
      email: 'new@example.com',
      name: 'Existing User',
    });

    expect(txSpy).not.toHaveBeenCalled();
    expect(updated.id).toBe(created.id);
    expect(updated.email).toBe('new@example.com');
  });
});
