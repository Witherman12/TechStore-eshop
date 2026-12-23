using Microsoft.EntityFrameworkCore;
using TechStore.Api.Data;
using TechStore.Api.Entities;

namespace TechStore.Api.Repositories;

public class UserRepository : IUserRepository
{
    private readonly AppDbContext _context;

    public UserRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<User?> GetByUsernameAsync(string username)
    {
        return await _context.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Username == username);
    }

    public async Task<bool> ExistsByUsernameAsync(string username)
    {
        return await _context.Users
            .AnyAsync(u => u.Username == username);
    }

    public async Task<bool> ExistsByEmailAsync(string email)
    {
        return await _context.Users
            .AnyAsync(u => u.Email == email);
    }

    public async Task<User> CreateAsync(User user)
    {
        await _context.Users.AddAsync(user);
        await _context.SaveChangesAsync();
        return user;
    }

    public Task<User?> GetByIdAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        return _context.Users
            .AsNoTracking()
            .SingleOrDefaultAsync(
                user => user.Id == userId,
                cancellationToken);
    }

    public Task<bool> IsActiveAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        return _context.Users.AnyAsync(
            user => user.Id == userId &&
                    user.PasswordHash != User.AnonymizedPasswordHash,
            cancellationToken);
    }

    public async Task<bool> TryAnonymizeAsync(
        Guid userId,
        string anonymousUsername,
        string anonymousEmail,
        CancellationToken cancellationToken)
    {
        var affectedRows = await _context.Users
            .Where(user =>
                user.Id == userId &&
                user.Role == UserRole.Customer &&
                user.PasswordHash != User.AnonymizedPasswordHash)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(
                    user => user.Username,
                    anonymousUsername)
                .SetProperty(
                    user => user.Email,
                    anonymousEmail)
                .SetProperty(
                    user => user.PasswordHash,
                    User.AnonymizedPasswordHash),
                cancellationToken);

        return affectedRows == 1;
    }
}