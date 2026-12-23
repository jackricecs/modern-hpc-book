#include <stdint.h>
#include <stdio.h>

// Clang or GCC: return true exactly when the destination cannot hold the sum.
extern "C" bool checked_u(uint32_t a, uint32_t b, uint32_t* out) {
    return __builtin_add_overflow(a, b, out);
}
extern "C" bool checked_s(int32_t a, int32_t b, int32_t* out) {
    return __builtin_add_overflow(a, b, out);
}

int main() {
    const int32_t pairs[][2] = {
        {1, 1}, {INT32_MAX, 1}, {-1, 1}, {INT32_MIN, INT32_MIN}
    };
    for (const auto& row : pairs) {
        int32_t a = row[0], b = row[1], s;
        uint32_t u;
        bool cf = checked_u(uint32_t(a), uint32_t(b), &u);
        bool of = checked_s(a, b, &s);
        int64_t exact = int64_t(a) + b;
        uint64_t wide = uint64_t(uint32_t(a)) + uint32_t(b);
        if (cf != (wide > UINT32_MAX) ||
            of != (exact < INT32_MIN || exact > INT32_MAX) ||
            u != uint32_t(wide) || u != uint32_t(s)) return 1;
        printf("%lld + (%lld) -> %lld  CF=%d OF=%d\n",
               (long long)a, (long long)b, (long long)s, int(cf), int(of));
    }
}
