checked_u:                              # @checked_u
	add	ecx, edx
	setb	al
	mov	dword ptr [r8], ecx
	ret
checked_s:                              # @checked_s
	add	ecx, edx
	seto	al
	mov	dword ptr [r8], ecx
	ret
