kahan_step:
	vsubss	xmm0, xmm2, dword ptr [rdx]
	vmovss	xmm1, dword ptr [rcx]
	vaddss	xmm2, xmm1, xmm0
	vsubss	xmm1, xmm2, xmm1
	vsubss	xmm0, xmm1, xmm0
	vmovss	dword ptr [rdx], xmm0
	vmovss	dword ptr [rcx], xmm2
	ret
