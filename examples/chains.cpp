#include <array>
#include <chrono>
#include <cstdint>
#include <cstdio>

using U = std::uint32_t;
using State = std::array<U,4>;
using Kernel = void (*)(U*, U, unsigned);

extern "C" void serial(U* s, U k, unsigned n) {
    for (unsigned j = 0; j < 4; ++j) {
        U a = s[j];
        for (unsigned i = 0; i < n; i += 4) {
            a = a*k + 7;
            a = a*k + 7;
            a = a*k + 7;
            a = a*k + 7;
        }
        s[j] = a;
    }
}

extern "C" void parallel4(U* s, U k, unsigned n) {
    U a=s[0], b=s[1], c=s[2], d=s[3];
    for (unsigned i = 0; i < n; ++i) {
        a = a*k + 7;
        b = b*k + 7;
        c = c*k + 7;
        d = d*k + 7;
    }
    s[0]=a; s[1]=b; s[2]=c; s[3]=d;
}

constexpr unsigned count = 1u << 20;
constexpr U factor = 65599;
constexpr State seeds{10,7,1,12};

long long measure(Kernel fn, State& result) {
    using Clock = std::chrono::steady_clock;
    Kernel volatile call = fn;
    result = seeds;
    const auto start = Clock::now();
    call(result.data(), factor, count);
    const auto elapsed = Clock::now() - start;
    return std::chrono::duration_cast<std::chrono::nanoseconds>(elapsed).count();
}

int main() {
    State reference = seeds;
    for (auto& v : reference)
        for (unsigned i = 0; i < count; ++i) v = v*factor + 7;
    std::puts("pair serial_ns parallel4_ns");
    for (int i = -2; i < 9; ++i) {
        State x, y;
        long long a, b;
        if (i % 2 == 0) { a = measure(serial,x); b = measure(parallel4,y); }
        else { b = measure(parallel4,y); a = measure(serial,x); }
        if (x != reference || y != reference) return 1;
        if (i >= 0) std::printf("%d %lld %lld\n", i, a, b);
    }
    std::puts("PASS 4 x 1048576 updates");
}
