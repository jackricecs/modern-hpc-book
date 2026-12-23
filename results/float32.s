separate:
	vmulss	xmm0, xmm0, xmm1
	vaddss	xmm0, xmm0, xmm2
	ret
fused:
	vfmadd213ss	xmm0, xmm1, xmm2
	ret
