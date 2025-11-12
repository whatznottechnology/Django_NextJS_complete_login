export default function SignupLeftSection() {
  return (
    <div className="hidden lg:flex lg:w-[55%] bg-gradient-to-br from-amber-500 via-amber-600 to-amber-700 relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-20 left-20 w-72 h-72 bg-white rounded-full blur-3xl"></div>
        <div className="absolute bottom-20 right-20 w-96 h-96 bg-white rounded-full blur-3xl"></div>
      </div>
      
      <div className="w-full h-screen flex items-center justify-center p-8 relative z-10">
        <div className="max-w-lg mx-auto w-full">
          {/* Greeting */}
          <h1 className="text-5xl font-bold mb-4 leading-tight text-white">
            Welcome to
            <br />
            SignupLogin System!
            <span className="inline-block ml-2">✨</span>
          </h1>

          {/* Tagline */}
          <p className="text-lg text-amber-100 leading-relaxed">
            Join thousands of freelancers and clients. Get started in less than a minute!
          </p>

          {/* Footer text */}
          <div className="mt-12 pt-8 border-t border-white/20">
            <p className="text-sm text-amber-200">
              © 2025 SignupLogin System. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
