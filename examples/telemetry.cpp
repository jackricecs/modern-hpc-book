#include <cmath>
#include <cstdio>

struct Stats {
    int n = 0;
    double mean = 0, m2 = 0;
    void add(double x) {
        double d = x - mean;
        mean += d / ++n;
        m2 += d * (x - mean);
    }
    double variance() const { return m2 / n; }
};

int main() {
    long long start = 1700000000000000LL, end = start + 1000;
    float late = float(end / 1e6) - float(start / 1e6);
    double early = (end - start) / 1e6;
    std::printf("elapsed: late=%.9g early=%.9g s\n", late, early);

    float h = 0x1p-12f;
    float radius = std::sqrt(1.0f + h * h);
    float direct = radius - 1;
    float stable = h * h / (radius + 1);
    std::printf("extra: direct=%.9g stable=%.9g\n", direct, stable);

    double sum = 0, squares = 0;
    Stats stats;
    int offsets[] = {-2, 2, -1, 1};
    for (int d : offsets) {
        double x = 1e9 + d;
        sum += x;
        squares += x * x;
        stats.add(x);
    }
    double mean = sum / stats.n;
    double raw = squares / stats.n - mean * mean;
    std::printf("variance: raw=%.17g online=%.17g\n", raw, stats.variance());
    if (late != 0 || early != 0.001 || direct != 0 || stable != 0x1p-25f) return 1;
    if (raw != 0 || std::abs(stats.variance() - 2.5) > 1e-6) return 1;
    std::puts("PASS");
}
